/**
 * @file T-03 Base64 Encode / Decode tool page (FEAT-T-03).
 *
 * Architecture & compliance:
 * - Pure local browser execution via self-built RFC 4648 engine (`src/utils/base64Tool/`).
 * - Never uses native `btoa()` / `atob()`, never logs input/output, never writes to
 *   localStorage / sessionStorage / IndexedDB, never sends network requests.
 * - Content-First layout: no large visual hero heading, single-row compact toolbar,
 *   fixed font-weight controls for 0px shift, independent read-only output pane,
 *   and dedicated status/error banner.
 * - Explicit manual triggers, immediate invalidation on input/config change,
 *   monotonic taskId race protection, and always-available Clear action on error states.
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
} from "react";
import {
  AlertCircle,
  ArrowDownUp,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  FileCode2,
  FileUp,
  Info,
  Lock,
  Unlock,
  Upload,
  WrapText,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  BASE64_TOOL_LIMITS,
  decodeBase64ToBytes,
  decodeBase64ToText,
  encodeFileBytesToBase64,
  encodeTextToBase64,
  measureUtf8Bytes,
  type Base64BytesDecodeOutcome,
  type Base64TextDecodeOutcome,
  type Base64TextEncodeOutcome,
  type Base64Variant,
} from "../../utils/base64Tool/index.ts";
import { errorCodeToI18nKey, useBase64Translation } from "./i18n";
import { BASE64_TEXT_SAMPLE } from "./sample";
import { Base64TaskController } from "./taskController";
import "./base64.css";

type WorkspaceMode = "text" | "file";
type FileDirection = "file-to-base64" | "base64-to-file";

type ActiveOutcome =
  | { kind: "text-encode"; data: Base64TextEncodeOutcome }
  | { kind: "text-decode"; data: Base64TextDecodeOutcome }
  | { kind: "file-encode"; data: Base64TextEncodeOutcome }
  | { kind: "file-decode"; data: Base64BytesDecodeOutcome };

interface SelectedFileMeta {
  name: string;
  mimeType: string;
  size: number;
}

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatSizeRatio(inputBytes: number, outputBytes: number): string {
  if (inputBytes <= 0) return "0%";
  const delta = ((outputBytes - inputBytes) / inputBytes) * 100;
  const sign = delta > 0 ? "+" : "";
  return `${sign}${delta.toFixed(1)}%`;
}

export default function Base64Page() {
  const copy = useCatalogTranslation();
  const { t } = useBase64Translation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory state; starts clean/empty (sample is only user-triggered).
  const [mode, setMode] = useState<WorkspaceMode>("text");
  const [fileDirection, setFileDirection] =
    useState<FileDirection>("file-to-base64");

  const [textInput, setTextInput] = useState("");
  const [fileBase64Input, setFileBase64Input] = useState("");
  const [selectedFile, setSelectedFile] = useState<SelectedFileMeta | null>(
    null,
  );
  const [selectedFileBytes, setSelectedFileBytes] = useState<Uint8Array | null>(
    null,
  );
  const [downloadFileName, setDownloadFileName] = useState("decoded.bin");

  // Options (reset to defaults on Clear)
  const [variant, setVariant] = useState<Base64Variant>("standard");
  const [omitPadding, setOmitPadding] = useState(false);
  const [mimeLineWrap, setMimeLineWrap] = useState(false);
  const [fileAsDataUri, setFileAsDataUri] = useState(false);

  // Pure in-memory view preference
  const [outputWrap, setOutputWrap] = useState(true);
  const [isDragging, setIsDragging] = useState(false);

  // Task & result state
  const [outcome, setOutcome] = useState<ActiveOutcome | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [copied, setCopied] = useState(false);

  const [controller] = useState(() => new Base64TaskController());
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

  const invalidateResult = useCallback(() => {
    controller.invalidate();
    setOutcome(null);
    setIsProcessing(false);
    setCopied(false);
  }, [controller]);

  const triggerBlobDownload = useCallback(
    (blob: Blob, filename: string) => {
      try {
        if (
          typeof URL === "undefined" ||
          typeof URL.createObjectURL !== "function"
        ) {
          throw new Error("Blob URL unavailable");
        }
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

  // --- Mode & Option Handlers (immediately invalidate stale results) ---
  const handleModeChange = useCallback(
    (nextMode: WorkspaceMode) => {
      if (nextMode === mode) return;
      setMode(nextMode);
      invalidateResult();
    },
    [invalidateResult, mode],
  );

  const handleFileDirectionChange = useCallback(
    (nextDir: FileDirection) => {
      if (nextDir === fileDirection) return;
      setFileDirection(nextDir);
      invalidateResult();
    },
    [fileDirection, invalidateResult],
  );

  const handleVariantChange = useCallback(
    (nextVariant: Base64Variant) => {
      if (nextVariant === variant) return;
      setVariant(nextVariant);
      invalidateResult();
    },
    [invalidateResult, variant],
  );

  const handleOmitPaddingToggle = useCallback(
    (checked: boolean) => {
      setOmitPadding(checked);
      invalidateResult();
    },
    [invalidateResult],
  );

  const handleMimeLineWrapToggle = useCallback(
    (checked: boolean) => {
      setMimeLineWrap(checked);
      invalidateResult();
    },
    [invalidateResult],
  );

  const handleFileAsDataUriChange = useCallback(
    (asDataUri: boolean) => {
      if (asDataUri === fileAsDataUri) return;
      setFileAsDataUri(asDataUri);
      invalidateResult();
    },
    [fileAsDataUri, invalidateResult],
  );

  const handleTextInputChange = useCallback(
    (nextValue: string) => {
      setTextInput(nextValue);
      invalidateResult();
    },
    [invalidateResult],
  );

  const handleFileBase64InputChange = useCallback(
    (nextValue: string) => {
      setFileBase64Input(nextValue);
      invalidateResult();
    },
    [invalidateResult],
  );

  // --- Explicit Manual Operations ---
  const handleTextEncode = useCallback(() => {
    setCopied(false);
    const snapshot = textInput;
    const opts = { variant, omitPadding, mimeLineWrap };
    controller.submitSync(() => encodeTextToBase64(snapshot, opts), {
      onStart: () => {
        setIsProcessing(true);
        setOutcome(null);
      },
      onComplete: (_taskId, data) => {
        setIsProcessing(false);
        setOutcome({ kind: "text-encode", data });
      },
    });
  }, [controller, mimeLineWrap, omitPadding, textInput, variant]);

  const handleTextDecode = useCallback(() => {
    setCopied(false);
    const snapshot = textInput;
    const allowUnpadded = variant === "url" || omitPadding;
    const opts = { variant, allowUnpadded };
    controller.submitSync(() => decodeBase64ToText(snapshot, opts), {
      onStart: () => {
        setIsProcessing(true);
        setOutcome(null);
      },
      onComplete: (_taskId, data) => {
        setIsProcessing(false);
        setOutcome({ kind: "text-decode", data });
      },
    });
  }, [controller, omitPadding, textInput, variant]);

  const runEncodeSelectedFile = useCallback(
    (bytes: Uint8Array, mimeType: string) => {
      setCopied(false);
      const opts = {
        variant,
        omitPadding,
        mimeLineWrap,
        asDataUri: fileAsDataUri,
        mimeType,
      };
      controller.submitSync(() => encodeFileBytesToBase64(bytes, opts), {
        onStart: () => {
          setIsProcessing(true);
          setOutcome(null);
        },
        onComplete: (_taskId, data) => {
          setIsProcessing(false);
          setOutcome({ kind: "file-encode", data });
        },
      });
    },
    [controller, fileAsDataUri, mimeLineWrap, omitPadding, variant],
  );

  const handleFileSelected = useCallback(
    (file: File) => {
      setCopied(false);
      const mimeType = file.type || "application/octet-stream";
      setSelectedFile({
        name: file.name,
        mimeType,
        size: file.size,
      });
      setSelectedFileBytes(null);

      // Immediate pre-check before reading large files into memory (A-013 protection)
      if (file.size === 0) {
        invalidateResult();
        setOutcome({
          kind: "file-encode",
          data: { ok: false, error: { code: "EMPTY_INPUT" } },
        });
        return;
      }
      if (file.size > BASE64_TOOL_LIMITS.maxFileBytes) {
        invalidateResult();
        setOutcome({
          kind: "file-encode",
          data: {
            ok: false,
            error: {
              code: "FILE_TOO_LARGE",
              maxBytes: BASE64_TOOL_LIMITS.maxFileBytes,
              actualBytes: file.size,
            },
          },
        });
        return;
      }

      const opts = {
        variant,
        omitPadding,
        mimeLineWrap,
        asDataUri: fileAsDataUri,
        mimeType,
      };

      controller.submitAsync(
        async () => {
          const buffer = await file.arrayBuffer();
          const bytes = new Uint8Array(buffer);
          const encoded = encodeFileBytesToBase64(bytes, opts);
          return { bytes, encoded };
        },
        {
          onStart: () => {
            setIsProcessing(true);
            setOutcome(null);
          },
          onComplete: (_taskId, { bytes, encoded }) => {
            setIsProcessing(false);
            setSelectedFileBytes(bytes);
            setOutcome({ kind: "file-encode", data: encoded });
          },
          onError: () => {
            setIsProcessing(false);
            setOutcome({
              kind: "file-encode",
              data: { ok: false, error: { code: "RESOURCE_EXHAUSTED" } },
            });
          },
        },
      );
    },
    [
      controller,
      fileAsDataUri,
      invalidateResult,
      mimeLineWrap,
      omitPadding,
      variant,
    ],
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

  const handleReEncodeFile = useCallback(() => {
    if (!selectedFile || !selectedFileBytes) {
      invalidateResult();
      setOutcome({
        kind: "file-encode",
        data: { ok: false, error: { code: "EMPTY_INPUT" } },
      });
      return;
    }
    runEncodeSelectedFile(selectedFileBytes, selectedFile.mimeType);
  }, [
    invalidateResult,
    runEncodeSelectedFile,
    selectedFile,
    selectedFileBytes,
  ]);

  const handleDecodeToFile = useCallback(() => {
    setCopied(false);
    const snapshot = fileBase64Input;
    const allowUnpadded = variant === "url" || omitPadding;
    const opts = {
      variant,
      allowUnpadded,
      maxBytes: Math.ceil((BASE64_TOOL_LIMITS.maxFileBytes * 4) / 3) + 1024,
    };
    controller.submitSync(() => decodeBase64ToBytes(snapshot, opts), {
      onStart: () => {
        setIsProcessing(true);
        setOutcome(null);
      },
      onComplete: (_taskId, data) => {
        setIsProcessing(false);
        setOutcome({ kind: "file-decode", data });
        if (data.ok) {
          const ext = data.dataUri?.extension ?? ".bin";
          setDownloadFileName(`decoded${ext}`);
        }
      },
    });
  }, [controller, fileBase64Input, omitPadding, variant]);

  // --- Derived Output & Actions ---
  const validTextOutput = useMemo(() => {
    if (!outcome) return null;
    if (
      (outcome.kind === "text-encode" ||
        outcome.kind === "text-decode" ||
        outcome.kind === "file-encode") &&
      outcome.data.ok
    ) {
      return outcome.data.output;
    }
    return null;
  }, [outcome]);

  const hasValidTextOutput = validTextOutput !== null;

  const binaryFallbackInfo = useMemo(() => {
    if (
      outcome?.kind === "text-decode" &&
      !outcome.data.ok &&
      outcome.data.error.code === "INVALID_UTF8_BINARY" &&
      outcome.data.error.binaryBytes
    ) {
      return {
        bytes: outcome.data.error.binaryBytes,
        mimeType:
          outcome.data.error.dataUri?.mimeType ?? "application/octet-stream",
        extension: outcome.data.error.dataUri?.extension ?? ".bin",
      };
    }
    return null;
  }, [outcome]);

  const decodedFileInfo = useMemo(() => {
    if (outcome?.kind === "file-decode" && outcome.data.ok) {
      return {
        bytes: outcome.data.bytes,
        mimeType: outcome.data.dataUri?.mimeType ?? "application/octet-stream",
        extension: outcome.data.dataUri?.extension ?? ".bin",
        inputBytes: outcome.data.inputBytes,
        outputBytes: outcome.data.outputBytes,
      };
    }
    return null;
  }, [outcome]);

  const handleSwap = useCallback(() => {
    if (mode !== "text" || validTextOutput === null) return;
    setTextInput(validTextOutput);
    invalidateResult();
    toast.info(t("toastSwapped"));
  }, [invalidateResult, mode, t, validTextOutput]);

  const handleLoadSample = useCallback(() => {
    setMode("text");
    setTextInput(BASE64_TEXT_SAMPLE);
    invalidateResult();
    toast.info(t("toastSampleLoaded"));
  }, [invalidateResult, t]);

  const isPristine =
    textInput === "" &&
    fileBase64Input === "" &&
    selectedFile === null &&
    selectedFileBytes === null &&
    outcome === null &&
    !isProcessing &&
    variant === "standard" &&
    !omitPadding &&
    !mimeLineWrap &&
    !fileAsDataUri;

  const handleClear = useCallback(() => {
    // Always available whenever any input, error, result, or non-default option exists.
    if (isPristine) return;
    setTextInput("");
    setFileBase64Input("");
    setSelectedFile(null);
    setSelectedFileBytes(null);
    setDownloadFileName("decoded.bin");
    setVariant("standard");
    setOmitPadding(false);
    setMimeLineWrap(false);
    setFileAsDataUri(false);
    invalidateResult();
    toast.info(t("toastCleared"));
  }, [invalidateResult, isPristine, t]);

  const handleCopyResult = useCallback(async () => {
    if (!hasValidTextOutput || validTextOutput === null) return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(validTextOutput);
      setCopied(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopied(false), 1800);
      toast.success(t("toastCopied"));
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [hasValidTextOutput, t, validTextOutput]);

  const handleDownloadTextResult = useCallback(() => {
    if (!hasValidTextOutput || validTextOutput === null) return;
    const filename =
      outcome?.kind === "text-decode"
        ? `decoded${outcome.data.ok && outcome.data.dataUri ? outcome.data.dataUri.extension : ".txt"}`
        : "base64-output.txt";
    const blob = new Blob([validTextOutput], {
      type: "text/plain;charset=utf-8",
    });
    triggerBlobDownload(blob, filename);
  }, [hasValidTextOutput, outcome, triggerBlobDownload, validTextOutput]);

  const handleDownloadBinary = useCallback(
    (bytes: Uint8Array, mimeType: string, filename: string) => {
      const safeName = filename.trim() || "decoded.bin";
      const copyBuffer = new Uint8Array(bytes.byteLength);
      copyBuffer.set(bytes);
      const blob = new Blob([copyBuffer], { type: mimeType });
      triggerBlobDownload(blob, safeName);
    },
    [triggerBlobDownload],
  );

  // --- Deferred Input Metrics ---
  const deferredTextInput = useDeferredValue(textInput);
  const deferredFileBase64Input = useDeferredValue(fileBase64Input);

  const textInputStats = useMemo(
    () => ({
      chars: deferredTextInput.length,
      bytes: measureUtf8Bytes(deferredTextInput),
    }),
    [deferredTextInput],
  );

  const fileBase64Stats = useMemo(
    () => ({
      chars: deferredFileBase64Input.length,
      bytes: measureUtf8Bytes(deferredFileBase64Input),
    }),
    [deferredFileBase64Input],
  );

  const outputMetricsText = useMemo(() => {
    if (!outcome || !outcome.data.ok) return "";
    const inBytes = outcome.data.inputBytes;
    const outBytes = outcome.data.outputBytes;
    if (inBytes > 0) {
      return t("metricsOutputRatio", {
        bytes: formatByteSize(outBytes),
        ratio: formatSizeRatio(inBytes, outBytes),
      });
    }
    return t("metricsOutput", { bytes: formatByteSize(outBytes) });
  }, [outcome, t]);

  // --- Feedback Bar Rendering ---
  const showFeedbackBar = isProcessing || outcome !== null;

  const feedbackMeta = useMemo(() => {
    if (isProcessing) {
      return {
        tone: "info" as const,
        title: "",
        message: t("statusProcessing"),
        position: undefined as number | undefined,
        dataUriMime: undefined as string | undefined,
        hasBom: false,
      };
    }
    if (!outcome) return null;

    if (!outcome.data.ok) {
      const err = outcome.data.error;
      const key = errorCodeToI18nKey(err.code);
      const maxSize =
        err.code === "INPUT_TOO_LARGE"
          ? formatByteSize(err.maxBytes ?? BASE64_TOOL_LIMITS.maxTextBytes)
          : err.code === "FILE_TOO_LARGE"
            ? formatByteSize(err.maxBytes ?? BASE64_TOOL_LIMITS.maxFileBytes)
            : undefined;
      return {
        tone:
          err.code === "INVALID_UTF8_BINARY"
            ? ("binary" as const)
            : ("error" as const),
        title: t("statusFailedTitle"),
        message: maxSize ? t(key, { maxSize }) : t(key),
        position: err.position,
        dataUriMime: err.dataUri?.mimeType,
        hasBom: false,
      };
    }

    if (outcome.kind === "text-encode") {
      const res = outcome.data;
      const variantName =
        res.variant === "url" ? t("badgeUrlSafe") : t("badgeStandard");
      return {
        tone: "success" as const,
        title: t("statusEncoded", {
          variant: variantName,
          padding: res.omitPadding ? t("badgeNoPadding") : "",
          wrap: res.mimeLineWrap ? t("badgeMimeWrap") : "",
        }),
        message: "",
        position: undefined,
        dataUriMime: undefined,
        hasBom: false,
      };
    }

    if (outcome.kind === "file-encode") {
      const res = outcome.data;
      const variantName =
        res.variant === "url" ? t("badgeUrlSafe") : t("badgeStandard");
      return {
        tone: "success" as const,
        title: res.asDataUri
          ? t("statusEncodedDataUri", {
              mime: res.mimeType ?? "application/octet-stream",
            })
          : t("statusEncoded", {
              variant: variantName,
              padding: res.omitPadding ? t("badgeNoPadding") : "",
              wrap: res.mimeLineWrap ? t("badgeMimeWrap") : "",
            }),
        message: "",
        position: undefined,
        dataUriMime: undefined,
        hasBom: false,
      };
    }

    if (outcome.kind === "text-decode") {
      const res = outcome.data;
      const variantName =
        res.variant === "url" ? t("badgeUrlSafe") : t("badgeStandard");
      return {
        tone: "success" as const,
        title: t("statusDecoded", { variant: variantName }),
        message: "",
        position: undefined,
        dataUriMime: res.dataUri?.mimeType,
        hasBom: res.hasLeadingBom,
      };
    }

    const res = outcome.data;
    return {
      tone: "success" as const,
      title: t("statusDecodedBinaryFile", {
        size: formatByteSize(res.outputBytes),
        mime: res.dataUri?.mimeType ?? t("fileUnknownMime"),
      }),
      message: "",
      position: undefined,
      dataUriMime: res.dataUri?.mimeType,
      hasBom: false,
    };
  }, [isProcessing, outcome, t]);

  const optionsLockedByDataUri =
    mode === "file" && fileDirection === "file-to-base64" && fileAsDataUri;

  return (
    <ToolPageLayout
      title={copy.tool("base64", "name")}
      description={copy.tool("base64", "description")}
      className="b64-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="b64-shell">
        {/* Single-row compact toolbar */}
        <div className="b64-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="b64-toolbar-group">
            {/* Mode Switch */}
            <div
              className="b64-segmented"
              role="tablist"
              aria-label={t("toolLabel")}
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "text"}
                className={`b64-segmented-btn${mode === "text" ? " is-active" : ""}`}
                onClick={() => handleModeChange("text")}
                data-testid="b64-mode-text"
              >
                {t("modeText")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "file"}
                className={`b64-segmented-btn${mode === "file" ? " is-active" : ""}`}
                onClick={() => handleModeChange("file")}
                data-testid="b64-mode-file"
              >
                {t("modeFile")}
              </button>
            </div>

            <span className="b64-toolbar-divider" aria-hidden="true" />

            {mode === "text" ? (
              <>
                <button
                  type="button"
                  className="b64-btn b64-btn--primary"
                  onClick={handleTextEncode}
                  data-testid="b64-btn-encode"
                >
                  <Lock size={14} aria-hidden="true" />
                  {t("actionEncode")}
                </button>
                <button
                  type="button"
                  className="b64-btn"
                  onClick={handleTextDecode}
                  data-testid="b64-btn-decode"
                >
                  <Unlock size={14} aria-hidden="true" />
                  {t("actionDecode")}
                </button>
                <button
                  type="button"
                  className="b64-btn"
                  onClick={handleSwap}
                  disabled={!hasValidTextOutput}
                  title={t("actionSwapTitle")}
                  data-testid="b64-btn-swap"
                >
                  <ArrowRightLeft size={14} aria-hidden="true" />
                  {t("actionSwap")}
                </button>
              </>
            ) : (
              <>
                <div className="b64-segmented" role="group">
                  <button
                    type="button"
                    aria-pressed={fileDirection === "file-to-base64"}
                    className={`b64-segmented-btn${fileDirection === "file-to-base64" ? " is-active" : ""}`}
                    onClick={() => handleFileDirectionChange("file-to-base64")}
                    data-testid="b64-file-dir-encode"
                  >
                    {t("fileDirToBase64")}
                  </button>
                  <button
                    type="button"
                    aria-pressed={fileDirection === "base64-to-file"}
                    className={`b64-segmented-btn${fileDirection === "base64-to-file" ? " is-active" : ""}`}
                    onClick={() => handleFileDirectionChange("base64-to-file")}
                    data-testid="b64-file-dir-decode"
                  >
                    {t("fileDirToFile")}
                  </button>
                </div>

                {fileDirection === "file-to-base64" ? (
                  <>
                    <div className="b64-segmented" role="group">
                      <button
                        type="button"
                        aria-pressed={!fileAsDataUri}
                        className={`b64-segmented-btn${!fileAsDataUri ? " is-active" : ""}`}
                        onClick={() => handleFileAsDataUriChange(false)}
                        data-testid="b64-format-pure"
                      >
                        {t("optionPureBase64")}
                      </button>
                      <button
                        type="button"
                        aria-pressed={fileAsDataUri}
                        className={`b64-segmented-btn${fileAsDataUri ? " is-active" : ""}`}
                        onClick={() => handleFileAsDataUriChange(true)}
                        data-testid="b64-format-datauri"
                      >
                        {t("optionDataUri")}
                      </button>
                    </div>
                    {selectedFileBytes && (
                      <button
                        type="button"
                        className="b64-btn b64-btn--primary"
                        onClick={handleReEncodeFile}
                        data-testid="b64-btn-reencode"
                      >
                        <Lock size={14} aria-hidden="true" />
                        {t("actionEncode")}
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    className="b64-btn b64-btn--primary"
                    onClick={handleDecodeToFile}
                    data-testid="b64-btn-decode-file"
                  >
                    <ArrowDownUp size={14} aria-hidden="true" />
                    {t("actionDecodeFile")}
                  </button>
                )}
              </>
            )}

            <span className="b64-toolbar-divider" aria-hidden="true" />

            {/* Variant Switch */}
            <div
              className="b64-segmented"
              role="radiogroup"
              aria-label={t("variantLabel")}
              title={
                optionsLockedByDataUri ? t("dataUriLockedHint") : undefined
              }
            >
              <button
                type="button"
                role="radio"
                aria-checked={variant === "standard"}
                disabled={optionsLockedByDataUri}
                className={`b64-segmented-btn${variant === "standard" ? " is-active" : ""}`}
                onClick={() => handleVariantChange("standard")}
                data-testid="b64-variant-standard"
              >
                {t("variantStandard")}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={variant === "url"}
                disabled={optionsLockedByDataUri}
                className={`b64-segmented-btn${variant === "url" ? " is-active" : ""}`}
                onClick={() => handleVariantChange("url")}
                data-testid="b64-variant-url"
              >
                {t("variantUrl")}
              </button>
            </div>

            {/* No Padding toggle */}
            <label
              className={`b64-check${optionsLockedByDataUri ? " is-disabled" : ""}`}
              title={
                optionsLockedByDataUri ? t("dataUriLockedHint") : undefined
              }
            >
              <input
                type="checkbox"
                checked={omitPadding}
                disabled={optionsLockedByDataUri}
                onChange={(e) => handleOmitPaddingToggle(e.target.checked)}
                data-testid="b64-opt-nopad"
              />
              {t("optionNoPadding")}
            </label>

            {/* Optional 76-char MIME line wrap (only relevant when encoding) */}
            {(mode === "text" || fileDirection === "file-to-base64") && (
              <label
                className={`b64-check${optionsLockedByDataUri ? " is-disabled" : ""}`}
                title={
                  optionsLockedByDataUri ? t("dataUriLockedHint") : undefined
                }
              >
                <input
                  type="checkbox"
                  checked={mimeLineWrap}
                  disabled={optionsLockedByDataUri}
                  onChange={(e) => handleMimeLineWrapToggle(e.target.checked)}
                  data-testid="b64-opt-wrap76"
                />
                {t("optionMimeWrap")}
              </label>
            )}
          </div>

          <div className="b64-toolbar-group">
            {mode === "text" && (
              <button
                type="button"
                className="b64-btn b64-btn--ghost"
                onClick={handleLoadSample}
                data-testid="b64-btn-sample"
              >
                <FileCode2 size={14} aria-hidden="true" />
                {t("actionLoadSample")}
              </button>
            )}
            <button
              type="button"
              className="b64-btn b64-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="b64-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>
            <ToolHelpButton toolId="base64" />
          </div>
        </div>

        {/* Dedicated status / error banner (zero height when idle) */}
        {showFeedbackBar && feedbackMeta && (
          <div
            className={`b64-feedback-bar${
              feedbackMeta.tone === "success"
                ? " b64-feedback-bar--success"
                : feedbackMeta.tone === "error"
                  ? " b64-feedback-bar--error"
                  : feedbackMeta.tone === "binary"
                    ? " b64-feedback-bar--binary"
                    : ""
            }`}
            role={
              feedbackMeta.tone === "error" || feedbackMeta.tone === "binary"
                ? "alert"
                : "status"
            }
            aria-live={
              feedbackMeta.tone === "error" || feedbackMeta.tone === "binary"
                ? undefined
                : "polite"
            }
            data-testid={
              feedbackMeta.tone === "error" || feedbackMeta.tone === "binary"
                ? "b64-error"
                : "b64-status"
            }
          >
            <div className="b64-feedback-main">
              {feedbackMeta.tone === "success" ? (
                <CheckCircle2
                  size={15}
                  className="b64-feedback-icon"
                  aria-hidden="true"
                />
              ) : feedbackMeta.tone === "error" ||
                feedbackMeta.tone === "binary" ? (
                <AlertCircle
                  size={15}
                  className="b64-feedback-icon"
                  aria-hidden="true"
                />
              ) : (
                <Info
                  size={15}
                  className="b64-feedback-icon"
                  aria-hidden="true"
                />
              )}

              {feedbackMeta.title && (
                <span className="b64-feedback-title">{feedbackMeta.title}</span>
              )}
              {feedbackMeta.position !== undefined && (
                <span className="b64-badge b64-badge--pos">
                  {t("positionBadge", { position: feedbackMeta.position })}
                </span>
              )}
              {feedbackMeta.message && (
                <span className="b64-feedback-message">
                  {feedbackMeta.message}
                </span>
              )}
            </div>

            <div className="b64-feedback-aside">
              {feedbackMeta.dataUriMime && (
                <span className="b64-badge" data-testid="b64-datauri-badge">
                  {t("badgeDataUri", { mime: feedbackMeta.dataUriMime })}
                </span>
              )}
              {feedbackMeta.hasBom && (
                <span className="b64-badge" data-testid="b64-bom-badge">
                  {t("badgeBomPreserved")}
                </span>
              )}
              {binaryFallbackInfo && (
                <button
                  type="button"
                  className="b64-btn b64-btn--sm b64-btn--primary"
                  onClick={() =>
                    handleDownloadBinary(
                      binaryFallbackInfo.bytes,
                      binaryFallbackInfo.mimeType,
                      `decoded${binaryFallbackInfo.extension}`,
                    )
                  }
                  data-testid="b64-btn-download-fallback-binary"
                >
                  <Download size={14} aria-hidden="true" />
                  {t("actionDownloadBinary")} ({binaryFallbackInfo.extension})
                </button>
              )}
            </div>
          </div>
        )}

        {/* Dual-pane Workspace */}
        {mode === "text" ? (
          <div className="b64-workspace">
            {/* Left: Text Input */}
            <div className="b64-pane">
              <div className="b64-pane-header">
                <div className="b64-pane-heading">
                  <label className="b64-pane-title" htmlFor="b64-text-input">
                    {t("inputTextTitle")}
                  </label>
                </div>
              </div>
              <textarea
                id="b64-text-input"
                className="b64-editor b64-editor--wrap"
                value={textInput}
                onChange={(e) => handleTextInputChange(e.target.value)}
                placeholder={t("inputTextPlaceholder")}
                spellCheck={false}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                data-testid="b64-input"
              />
              <div className="b64-pane-footer">
                <span data-testid="b64-input-metrics">
                  {t("metricsTextInput", {
                    chars: textInputStats.chars,
                    bytes: formatByteSize(textInputStats.bytes),
                  })}
                </span>
              </div>
            </div>

            {/* Right: Independent Read-only Output */}
            <div className="b64-pane">
              <div className="b64-pane-header">
                <div className="b64-pane-heading">
                  <label className="b64-pane-title" htmlFor="b64-text-output">
                    {t("outputTitle")}
                  </label>
                </div>
                <div className="b64-pane-actions">
                  <button
                    type="button"
                    className={`b64-btn b64-btn--sm b64-btn--toggle${outputWrap ? " is-active" : ""}`}
                    aria-pressed={outputWrap}
                    title={t("actionWordWrapTooltip")}
                    onClick={() => setOutputWrap((prev) => !prev)}
                    data-testid="b64-btn-wrap"
                  >
                    <WrapText size={14} aria-hidden="true" />
                    {t("actionWordWrap")}
                  </button>
                  <button
                    type="button"
                    className="b64-btn b64-btn--sm"
                    onClick={handleDownloadTextResult}
                    disabled={!hasValidTextOutput}
                    data-testid="b64-btn-download"
                  >
                    <Download size={14} aria-hidden="true" />
                    {t("actionDownloadTxt")}
                  </button>
                  <button
                    type="button"
                    className="b64-btn b64-btn--sm"
                    onClick={() => void handleCopyResult()}
                    disabled={!hasValidTextOutput}
                    data-testid="b64-btn-copy"
                  >
                    {copied ? (
                      <Check size={14} aria-hidden="true" />
                    ) : (
                      <Copy size={14} aria-hidden="true" />
                    )}
                    {t("actionCopyResult")}
                  </button>
                </div>
              </div>
              <textarea
                id="b64-text-output"
                className={`b64-editor b64-editor--readonly${outputWrap ? " b64-editor--wrap" : ""}`}
                value={validTextOutput ?? ""}
                readOnly
                placeholder={
                  binaryFallbackInfo
                    ? t("outputPlaceholderBinary")
                    : t("outputPlaceholderEmpty")
                }
                spellCheck={false}
                data-testid="b64-output"
              />
              <div className="b64-pane-footer">
                <span data-testid="b64-output-metrics">
                  {outputMetricsText || "—"}
                </span>
              </div>
            </div>
          </div>
        ) : fileDirection === "file-to-base64" ? (
          <div className="b64-workspace">
            {/* Left: File Dropzone & Metadata */}
            <div className="b64-pane">
              <div className="b64-pane-header">
                <div className="b64-pane-heading">
                  <span className="b64-pane-title">{t("fileDirToBase64")}</span>
                </div>
                <div className="b64-pane-actions">
                  <button
                    type="button"
                    className="b64-btn b64-btn--sm"
                    onClick={() => fileInputRef.current?.click()}
                    data-testid="b64-btn-select-file"
                  >
                    <FileUp size={14} aria-hidden="true" />
                    {selectedFile
                      ? t("actionReplaceFile")
                      : t("actionSelectFile")}
                  </button>
                </div>
              </div>
              <div className="b64-file-body">
                <input
                  ref={fileInputRef}
                  type="file"
                  className="b64-file-input"
                  onChange={handleFileInputChange}
                  data-testid="b64-file-input"
                />
                <div
                  className={`b64-dropzone${isDragging ? " is-dragging" : ""}`}
                  role="button"
                  tabIndex={0}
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
                  data-testid="b64-dropzone"
                >
                  <Upload size={22} aria-hidden="true" />
                  <div className="b64-dropzone-title">{t("dropzoneTitle")}</div>
                  <div className="b64-dropzone-hint">
                    {t("dropzoneHint", {
                      maxSize: formatByteSize(BASE64_TOOL_LIMITS.maxFileBytes),
                    })}
                  </div>
                </div>

                {selectedFile && (
                  <div className="b64-meta-grid" data-testid="b64-file-meta">
                    <div className="b64-meta-card">
                      <span className="b64-meta-label">
                        {t("fileMetaName")}
                      </span>
                      <span
                        className="b64-meta-value"
                        title={selectedFile.name}
                      >
                        {selectedFile.name}
                      </span>
                    </div>
                    <div className="b64-meta-card">
                      <span className="b64-meta-label">
                        {t("fileMetaMime")}
                      </span>
                      <span
                        className="b64-meta-value"
                        title={selectedFile.mimeType}
                      >
                        {selectedFile.mimeType}
                      </span>
                    </div>
                    <div className="b64-meta-card">
                      <span className="b64-meta-label">
                        {t("fileMetaSize")}
                      </span>
                      <span className="b64-meta-value">
                        {formatByteSize(selectedFile.size)}
                      </span>
                    </div>
                    <div className="b64-meta-card">
                      <span className="b64-meta-label">
                        {t("fileMetaOutputSize")}
                      </span>
                      <span className="b64-meta-value">
                        {outputMetricsText || "—"}
                      </span>
                    </div>
                  </div>
                )}
              </div>
              <div className="b64-pane-footer">
                <span>
                  {selectedFile
                    ? `${selectedFile.name} · ${formatByteSize(selectedFile.size)}`
                    : "—"}
                </span>
              </div>
            </div>

            {/* Right: Encoded File Base64 / Data URI Output */}
            <div className="b64-pane">
              <div className="b64-pane-header">
                <div className="b64-pane-heading">
                  <label className="b64-pane-title" htmlFor="b64-file-output">
                    {t("outputTitle")}
                  </label>
                </div>
                <div className="b64-pane-actions">
                  <button
                    type="button"
                    className={`b64-btn b64-btn--sm b64-btn--toggle${outputWrap ? " is-active" : ""}`}
                    aria-pressed={outputWrap}
                    title={t("actionWordWrapTooltip")}
                    onClick={() => setOutputWrap((prev) => !prev)}
                  >
                    <WrapText size={14} aria-hidden="true" />
                    {t("actionWordWrap")}
                  </button>
                  <button
                    type="button"
                    className="b64-btn b64-btn--sm"
                    onClick={handleDownloadTextResult}
                    disabled={!hasValidTextOutput}
                    data-testid="b64-btn-download"
                  >
                    <Download size={14} aria-hidden="true" />
                    {t("actionDownloadTxt")}
                  </button>
                  <button
                    type="button"
                    className="b64-btn b64-btn--sm"
                    onClick={() => void handleCopyResult()}
                    disabled={!hasValidTextOutput}
                    data-testid="b64-btn-copy"
                  >
                    {copied ? (
                      <Check size={14} aria-hidden="true" />
                    ) : (
                      <Copy size={14} aria-hidden="true" />
                    )}
                    {t("actionCopyResult")}
                  </button>
                </div>
              </div>
              <textarea
                id="b64-file-output"
                className={`b64-editor b64-editor--readonly${outputWrap ? " b64-editor--wrap" : ""}`}
                value={validTextOutput ?? ""}
                readOnly
                placeholder={t("outputFilePlaceholder")}
                spellCheck={false}
                data-testid="b64-output"
              />
              <div className="b64-pane-footer">
                <span data-testid="b64-output-metrics">
                  {outputMetricsText || "—"}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="b64-workspace">
            {/* Left: Base64 / Data URI Input for File Restore */}
            <div className="b64-pane">
              <div className="b64-pane-header">
                <div className="b64-pane-heading">
                  <label
                    className="b64-pane-title"
                    htmlFor="b64-file-b64-input"
                  >
                    {t("inputFileBase64Title")}
                  </label>
                </div>
              </div>
              <textarea
                id="b64-file-b64-input"
                className="b64-editor b64-editor--wrap"
                value={fileBase64Input}
                onChange={(e) => handleFileBase64InputChange(e.target.value)}
                placeholder={t("inputFileBase64Placeholder")}
                spellCheck={false}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                data-testid="b64-file-b64-input"
              />
              <div className="b64-pane-footer">
                <span>
                  {t("metricsTextInput", {
                    chars: fileBase64Stats.chars,
                    bytes: formatByteSize(fileBase64Stats.bytes),
                  })}
                </span>
              </div>
            </div>

            {/* Right: Decoded Binary File Summary & Download */}
            <div className="b64-pane">
              <div className="b64-pane-header">
                <div className="b64-pane-heading">
                  <span className="b64-pane-title">{t("outputTitle")}</span>
                </div>
                <div className="b64-pane-actions">
                  <button
                    type="button"
                    className="b64-btn b64-btn--sm b64-btn--primary"
                    disabled={!decodedFileInfo}
                    onClick={() => {
                      if (!decodedFileInfo) return;
                      handleDownloadBinary(
                        decodedFileInfo.bytes,
                        decodedFileInfo.mimeType,
                        downloadFileName,
                      );
                    }}
                    data-testid="b64-btn-download-restored"
                  >
                    <Download size={14} aria-hidden="true" />
                    {t("actionDownloadBinary")}
                  </button>
                </div>
              </div>
              <div className="b64-file-body">
                {decodedFileInfo ? (
                  <>
                    <div className="b64-meta-grid">
                      <div className="b64-meta-card">
                        <span className="b64-meta-label">
                          {t("fileMetaDetectedMime")}
                        </span>
                        <span className="b64-meta-value">
                          {decodedFileInfo.mimeType}
                        </span>
                      </div>
                      <div className="b64-meta-card">
                        <span className="b64-meta-label">
                          {t("fileMetaDecodedSize")}
                        </span>
                        <span className="b64-meta-value">
                          {formatByteSize(decodedFileInfo.outputBytes)}
                        </span>
                      </div>
                    </div>
                    <div className="b64-meta-card">
                      <label
                        className="b64-meta-label"
                        htmlFor="b64-download-filename"
                      >
                        {t("fileMetaDownloadName")}
                      </label>
                      <div className="b64-download-name-row">
                        <input
                          id="b64-download-filename"
                          type="text"
                          className="b64-download-name-input"
                          value={downloadFileName}
                          onChange={(e) => setDownloadFileName(e.target.value)}
                          data-testid="b64-download-filename"
                        />
                        <button
                          type="button"
                          className="b64-btn b64-btn--primary"
                          onClick={() =>
                            handleDownloadBinary(
                              decodedFileInfo.bytes,
                              decodedFileInfo.mimeType,
                              downloadFileName,
                            )
                          }
                        >
                          <Download size={14} aria-hidden="true" />
                          {t("actionDownloadBinary")}
                        </button>
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="b64-binary-empty">
                    <Download size={20} aria-hidden="true" />
                    <span>{t("outputDecodedFilePlaceholder")}</span>
                  </div>
                )}
              </div>
              <div className="b64-pane-footer">
                <span>{outputMetricsText || "—"}</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
