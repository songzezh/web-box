/**
 * @file T-39 HMAC Calculator page component (FEAT-T-39).
 *
 * Security & architecture guarantees:
 * - Pure local browser in-memory execution via `src/utils/hmacTool/` (Web Crypto API
 *   primary with zero-dependency pure TypeScript RFC 2104 fallback + Web Worker for files).
 * - Secret-grade privacy: ZERO uploads, ZERO third-party requests, ZERO console logging,
 *   ZERO browser persistent storage writes, ZERO sensitive input in error messages.
 * - Content-First layout: no large page heading, single-row compact toolbar (<= 44px desktop),
 *   roving-tabindex radiogroups, tabular-nums, scrollbar-gutter: stable, light/dark mode,
 *   unified ToolHelpButton, and Sticky Footer safe.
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
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  Crosshair,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FileCode2,
  FileUp,
  KeyRound,
  Play,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Upload,
  WrapText,
  X,
  XCircle,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  DEFAULT_HMAC_ALGORITHM,
  DEFAULT_HMAC_KEY_ENCODING,
  DEFAULT_HMAC_LINE_ENDING,
  DEFAULT_HMAC_MESSAGE_ENCODING,
  DEFAULT_HMAC_OUTPUT_ENCODING,
  HMAC_TOOL_ALGORITHMS,
  HMAC_TOOL_LIMITS,
  computeHmacInputMetrics,
  computeHmacText,
  decodeHmacInput,
  formatHmacDigest,
  formatHmacExportText,
  generateRandomKey,
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
  verifyHmacSignature,
  type HmacAlgorithmSelection,
  type HmacComputeOutcome,
  type HmacInputEncoding,
  type HmacLineEnding,
  type HmacOutputEncoding,
  type HmacPosition,
} from "../../utils/hmacTool/index.ts";
import {
  hmacErrorCodeToKey,
  hmacWarningCodeToKey,
  useHmacToolTranslation,
} from "./i18n";
import { HMAC_SAMPLE_PRESETS, type HmacSamplePreset } from "./samples";
import { HmacTaskController } from "./taskController";
import "./hmac-calculator.css";

type HmacSourceMode = "text" | "file";

const SOURCE_MODES: readonly HmacSourceMode[] = ["text", "file"];
const OUTPUT_ENCODINGS: readonly HmacOutputEncoding[] = [
  "hex-lower",
  "hex-upper",
  "base64",
  "base64url",
];
const INPUT_ENCODINGS: readonly HmacInputEncoding[] = [
  "utf-8",
  "hex",
  "base64",
];
const LINE_ENDINGS: readonly HmacLineEnding[] = ["lf", "crlf"];

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function HmacCalculatorPage() {
  const copy = useCatalogTranslation();
  const { t } = useHmacToolTranslation();
  const { resolvedTheme } = useTheme();

  // Pure in-memory workbench state; starts completely clean/empty (no auto-loaded example).
  const [sourceMode, setSourceMode] = useState<HmacSourceMode>("text");
  const [algorithm, setAlgorithm] = useState<HmacAlgorithmSelection>(
    DEFAULT_HMAC_ALGORITHM,
  );
  const [outputEncoding, setOutputEncoding] = useState<HmacOutputEncoding>(
    DEFAULT_HMAC_OUTPUT_ENCODING,
  );

  // Key state
  const [secretKey, setSecretKey] = useState("");
  const [keyEncoding, setKeyEncoding] = useState<HmacInputEncoding>(
    DEFAULT_HMAC_KEY_ENCODING,
  );
  const [showKey, setShowKey] = useState(false);

  // Text message state
  const [message, setMessage] = useState("");
  const [messageEncoding, setMessageEncoding] = useState<HmacInputEncoding>(
    DEFAULT_HMAC_MESSAGE_ENCODING,
  );
  const [lineEnding, setLineEnding] = useState<HmacLineEnding>(
    DEFAULT_HMAC_LINE_ENDING,
  );
  const [cursorPos, setCursorPos] = useState<HmacPosition>({
    line: 1,
    column: 1,
  });
  const [inputWrap, setInputWrap] = useState(true);
  const [outputWrap, setOutputWrap] = useState(true);

  // Local file state (pure memory File reference)
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileProgress, setFileProgress] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  // Computation & Verification state
  const [outcome, setOutcome] = useState<HmacComputeOutcome | null>(null);
  const [isComputing, setIsComputing] = useState(false);
  const [expectedSignature, setExpectedSignature] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sampleMenuOpen, setSampleMenuOpen] = useState(false);

  const [controller] = useState(() => new HmacTaskController());
  const keyInputRef = useRef<HTMLInputElement | null>(null);
  const messageTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const textImportInputRef = useRef<HTMLInputElement | null>(null);
  const sampleMenuRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );

  const deferredMessage = useDeferredValue(message);
  const messageMetrics = useMemo(
    () => computeHmacInputMetrics(deferredMessage),
    [deferredMessage],
  );

  // Live decoded byte length badge for Secret Key (never persists or logs key)
  const keyByteBadge = useMemo(() => {
    if (!secretKey) return { valid: true, bytes: 0 };
    const decoded = decodeHmacInput(
      secretKey,
      keyEncoding,
      HMAC_TOOL_LIMITS.maxKeyBytes,
      "key",
    );
    if (!decoded.ok) {
      return { valid: false, bytes: 0 };
    }
    const len = decoded.bytes.byteLength;
    decoded.bytes.fill(0);
    return { valid: true, bytes: len };
  }, [secretKey, keyEncoding]);

  // Constant-time verification against current computed results
  const verifyResult = useMemo(() => {
    if (!outcome || !outcome.ok) {
      return { status: "idle" as const, matchedIds: [] as string[] };
    }
    return verifyHmacSignature(expectedSignature, outcome.results);
  }, [expectedSignature, outcome]);

  // Cleanup all in-flight tasks, timers, and object URLs on unmount
  useEffect(() => {
    const revokes = pendingRevokesRef.current;
    return () => {
      controller.dispose();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      for (const [timer, url] of revokes.entries()) {
        clearTimeout(timer);
        URL.revokeObjectURL(url);
      }
      revokes.clear();
    };
  }, [controller]);

  // Close sample dropdown on outside click or Escape
  useEffect(() => {
    if (!sampleMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        sampleMenuRef.current &&
        !sampleMenuRef.current.contains(e.target as Node)
      ) {
        setSampleMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSampleMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [sampleMenuOpen]);

  // Invalidate stale results whenever key/message/encoding/algorithm changes
  const invalidateResults = useCallback(() => {
    controller.invalidate();
    setIsComputing(false);
    setFileProgress(0);
    setOutcome(null);
  }, [controller]);

  const executeComputation = useCallback(
    (overrides?: {
      sourceMode?: HmacSourceMode;
      algorithm?: HmacAlgorithmSelection;
      key?: string;
      keyEncoding?: HmacInputEncoding;
      message?: string;
      messageEncoding?: HmacInputEncoding;
      lineEnding?: HmacLineEnding;
      file?: File | null;
    }) => {
      const nextMode = overrides?.sourceMode ?? sourceMode;
      const nextAlgo = overrides?.algorithm ?? algorithm;
      const nextKey = overrides?.key ?? secretKey;
      const nextKeyEnc = overrides?.keyEncoding ?? keyEncoding;
      const nextMsg = overrides?.message ?? message;
      const nextMsgEnc = overrides?.messageEncoding ?? messageEncoding;
      const nextLineEnding = overrides?.lineEnding ?? lineEnding;
      const nextFile =
        overrides?.file !== undefined ? overrides.file : selectedFile;

      if (nextMode === "file") {
        if (!nextFile) {
          setOutcome(null);
          return;
        }
        controller.runFileHmac(nextFile, nextKey, {
          keyEncoding: nextKeyEnc,
          algorithm: nextAlgo,
          maxKeyBytes: HMAC_TOOL_LIMITS.maxKeyBytes,
          maxFileBytes: HMAC_TOOL_LIMITS.maxFileBytes,
          onStart: () => {
            setIsComputing(true);
            setFileProgress(0);
            setOutcome(null);
          },
          onProgress: (_taskId, pct) => {
            setFileProgress(pct);
          },
          onComplete: (_taskId, res) => {
            setIsComputing(false);
            if (!res.ok && res.error.code === "ABORTED") {
              setOutcome(null);
              return;
            }
            setOutcome(res);
          },
        });
        return;
      }

      controller.runAsync(
        (signal) =>
          computeHmacText(nextMsg, nextKey, {
            algorithm: nextAlgo,
            keyEncoding: nextKeyEnc,
            messageEncoding: nextMsgEnc,
            lineEnding: nextLineEnding,
            maxKeyBytes: HMAC_TOOL_LIMITS.maxKeyBytes,
            maxMessageBytes: HMAC_TOOL_LIMITS.maxTextBytes,
            signal,
          }),
        {
          onStart: () => {
            setIsComputing(true);
            setOutcome(null);
          },
          onComplete: (_taskId, res) => {
            setIsComputing(false);
            if (!res.ok && res.error.code === "ABORTED") {
              setOutcome(null);
              return;
            }
            setOutcome(res);
          },
        },
      );
    },
    [
      algorithm,
      controller,
      keyEncoding,
      lineEnding,
      message,
      messageEncoding,
      secretKey,
      selectedFile,
      sourceMode,
    ],
  );

  // Global IME-safe Ctrl/Cmd + Enter shortcut
  const handleShellKeyDown = useCallback(
    (e: ReactKeyboardEvent<HTMLDivElement>) => {
      if (e.nativeEvent.isComposing || e.keyCode === 229) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        executeComputation();
      }
    },
    [executeComputation],
  );

  // Roving tabindex keyboard helper for radiogroups
  const handleRadioKeyDown = <T extends string>(
    e: ReactKeyboardEvent<HTMLButtonElement>,
    options: readonly T[],
    current: T,
    onSelect: (next: T) => void,
  ) => {
    const idx = options.indexOf(current);
    if (idx < 0) return;
    let nextIdx = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = (idx + 1) % options.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = (idx - 1 + options.length) % options.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = options.length - 1;
    }
    if (nextIdx >= 0) {
      e.preventDefault();
      onSelect(options[nextIdx]);
      const parent = e.currentTarget.parentElement;
      const buttons =
        parent?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
      buttons?.[nextIdx]?.focus();
    }
  };

  const handleSourceModeChange = (next: HmacSourceMode) => {
    if (next === sourceMode) return;
    invalidateResults();
    setSourceMode(next);
  };

  const handleAlgorithmChange = (e: ChangeEvent<HTMLSelectElement>) => {
    invalidateResults();
    setAlgorithm(e.target.value as HmacAlgorithmSelection);
  };

  const handleKeyChange = (e: ChangeEvent<HTMLInputElement>) => {
    invalidateResults();
    setSecretKey(e.target.value);
  };

  const handleKeyEncodingChange = (next: HmacInputEncoding) => {
    if (next === keyEncoding) return;
    invalidateResults();
    setKeyEncoding(next);
  };

  const handleMessageChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    invalidateResults();
    const val = e.target.value;
    setMessage(val);
    setCursorPos(utf16OffsetToPosition(val, e.target.selectionStart));
  };

  const handleMessageSelect = (e: SyntheticEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    setCursorPos(utf16OffsetToPosition(target.value, target.selectionStart));
  };

  const handleMessageEncodingChange = (next: HmacInputEncoding) => {
    if (next === messageEncoding) return;
    invalidateResults();
    setMessageEncoding(next);
  };

  const handleLineEndingChange = (next: HmacLineEnding) => {
    if (next === lineEnding) return;
    invalidateResults();
    setLineEnding(next);
  };

  const handleGenerateRandomKey = () => {
    const targetEnc: "hex" | "base64" =
      keyEncoding === "base64" ? "base64" : "hex";
    const generated = generateRandomKey(32, targetEnc);
    if (!generated.ok) {
      invalidateResults();
      setOutcome({ ok: false, error: generated.error });
      return;
    }
    invalidateResults();
    setKeyEncoding(generated.encoding);
    setSecretKey(generated.key);
    toast.success(
      t("toastKeyGenerated", {
        encoding: generated.encoding === "base64" ? "Base64" : "Hex",
      }),
    );
  };

  const handleLoadSample = (preset: HmacSamplePreset) => {
    setSampleMenuOpen(false);
    invalidateResults();
    setSourceMode("text");
    setAlgorithm(preset.algorithm);
    setKeyEncoding(preset.keyEncoding);
    setMessageEncoding(preset.messageEncoding);
    setLineEnding(preset.lineEnding);
    setOutputEncoding(preset.outputEncoding);
    setSecretKey(preset.key);
    setMessage(preset.message);
    setExpectedSignature(preset.expectedSignature);
    setSelectedFile(null);
    setCursorPos({ line: 1, column: 1 });
    toast.success(t("toastSampleLoaded", { name: t(preset.titleKey) }));
    executeComputation({
      sourceMode: "text",
      algorithm: preset.algorithm,
      key: preset.key,
      keyEncoding: preset.keyEncoding,
      message: preset.message,
      messageEncoding: preset.messageEncoding,
      lineEnding: preset.lineEnding,
      file: null,
    });
  };

  const handleImportTextFile = async (file: File) => {
    if (file.size > HMAC_TOOL_LIMITS.maxTextBytes) {
      invalidateResults();
      setOutcome({
        ok: false,
        error: {
          code: "MESSAGE_TOO_LARGE",
          field: "message",
          maxBytes: HMAC_TOOL_LIMITS.maxTextBytes,
          actualBytes: file.size,
        },
      });
      return;
    }
    try {
      const content = await file.text();
      invalidateResults();
      setMessage(content);
      setCursorPos({ line: 1, column: 1 });
      toast.success(t("toastImported"));
    } catch {
      invalidateResults();
      setOutcome({
        ok: false,
        error: { code: "COMPUTE_FAILED", field: "message" },
      });
    }
  };

  const handleSelectLocalFile = (file: File) => {
    invalidateResults();
    setSelectedFile(file);
    if (secretKey) {
      executeComputation({ sourceMode: "file", file });
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    handleSelectLocalFile(file);
  };

  const handleTextFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    void handleImportTextFile(file);
  };

  const handleDropFile = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (sourceMode === "file") {
      handleSelectLocalFile(file);
    } else {
      void handleImportTextFile(file);
    }
  };

  const handleCancelFile = () => {
    controller.invalidate();
    setIsComputing(false);
    setFileProgress(0);
    toast.info(t("toastCancelled"));
  };

  const handleJumpToError = () => {
    if (!outcome || outcome.ok || !outcome.error.position) return;
    const pos = outcome.error.position;
    if (outcome.error.field === "key" && keyInputRef.current) {
      const el = keyInputRef.current;
      const start = positionToUtf16Offset(secretKey, pos);
      const end = getCodePointSelectionEnd(secretKey, start);
      el.focus();
      el.setSelectionRange(start, end);
      return;
    }
    if (outcome.error.field === "message" && messageTextareaRef.current) {
      const el = messageTextareaRef.current;
      const start = positionToUtf16Offset(message, pos);
      const end = getCodePointSelectionEnd(message, start);
      el.focus();
      el.setSelectionRange(start, end);
      setCursorPos(pos);
    }
  };

  const copyText = async (value: string, label: string, id: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId(null), 1500);
      toast.success(t("toastCopied", { label }));
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  };

  const handleExportTxt = () => {
    if (!outcome || !outcome.ok || outcome.results.length === 0) return;
    try {
      const text = formatHmacExportText(
        outcome.results,
        outputEncoding,
        sourceMode === "file" ? selectedFile?.name : undefined,
      );
      const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const filename =
        algorithm === "ALL"
          ? "hmac-signatures.txt"
          : `${algorithm.toLowerCase()}.txt`;
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      const timer = setTimeout(() => {
        URL.revokeObjectURL(url);
        pendingRevokesRef.current.delete(timer);
      }, 4000);
      pendingRevokesRef.current.set(timer, url);
      toast.success(t("toastDownloaded", { filename }));
    } catch {
      toast.error(t("toastDownloadFailed"));
    }
  };

  // Clear button is disabled ONLY in the completely clean initial state.
  const isCleanInitialState =
    secretKey === "" &&
    message === "" &&
    selectedFile === null &&
    expectedSignature === "" &&
    outcome === null &&
    !isComputing &&
    sourceMode === "text" &&
    algorithm === DEFAULT_HMAC_ALGORITHM &&
    outputEncoding === DEFAULT_HMAC_OUTPUT_ENCODING &&
    keyEncoding === DEFAULT_HMAC_KEY_ENCODING &&
    messageEncoding === DEFAULT_HMAC_MESSAGE_ENCODING &&
    lineEnding === DEFAULT_HMAC_LINE_ENDING;

  const handleClearAll = () => {
    controller.invalidate();
    setIsComputing(false);
    setFileProgress(0);
    setSourceMode("text");
    setAlgorithm(DEFAULT_HMAC_ALGORITHM);
    setOutputEncoding(DEFAULT_HMAC_OUTPUT_ENCODING);
    setSecretKey("");
    setKeyEncoding(DEFAULT_HMAC_KEY_ENCODING);
    setShowKey(false);
    setMessage("");
    setMessageEncoding(DEFAULT_HMAC_MESSAGE_ENCODING);
    setLineEnding(DEFAULT_HMAC_LINE_ENDING);
    setCursorPos({ line: 1, column: 1 });
    setSelectedFile(null);
    setExpectedSignature("");
    setOutcome(null);
    setSampleMenuOpen(false);
    toast.success(t("toastCleared"));
  };

  const singleDigest =
    outcome && outcome.ok && outcome.results.length === 1
      ? outcome.results[0]
      : null;

  const primarySignatureValue = singleDigest
    ? formatHmacDigest(singleDigest, outputEncoding)
    : outcome && outcome.ok
      ? outcome.results
          .map(
            (item) =>
              `${item.label}: ${formatHmacDigest(item, outputEncoding)}`,
          )
          .join("\n")
      : "";

  const renderErrorText = () => {
    if (!outcome || outcome.ok) return "";
    const err = outcome.error;
    return t(hmacErrorCodeToKey(err.code), {
      maxSize: err.maxBytes ? formatByteSize(err.maxBytes) : "",
      line: err.position?.line ?? 1,
      column: err.position?.column ?? 1,
    });
  };

  return (
    <ToolPageLayout
      title={copy.tool("hmac-calculator", "name")}
      description={copy.tool("hmac-calculator", "description")}
      className="hm-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme === "dark" ? "dark" : "light"}
      />

      <div className="hm-shell" onKeyDown={handleShellKeyDown}>
        {/* Top single-row compact toolbar (<= 44px desktop) */}
        <div className="hm-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          {/* Left: Input source radiogroup */}
          <div className="hm-toolbar-group">
            <div
              className="hm-segmented"
              role="radiogroup"
              aria-label={t("modeText")}
            >
              {SOURCE_MODES.map((m) => {
                const active = sourceMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`hm-segmented-btn${active ? " is-active" : ""}`}
                    onClick={() => handleSourceModeChange(m)}
                    onKeyDown={(e) =>
                      handleRadioKeyDown(
                        e,
                        SOURCE_MODES,
                        sourceMode,
                        handleSourceModeChange,
                      )
                    }
                  >
                    {m === "text" ? t("modeText") : t("modeFile")}
                  </button>
                );
              })}
            </div>

            <span className="hm-toolbar-divider" aria-hidden="true" />

            {/* Algorithm selector */}
            <select
              className="hm-select"
              value={algorithm}
              onChange={handleAlgorithmChange}
              aria-label="HMAC Algorithm"
            >
              {HMAC_TOOL_ALGORITHMS.map((spec) => (
                <option key={spec.id} value={spec.id}>
                  {spec.tier === "legacy"
                    ? `${spec.label} ${t("algoLegacySuffix")}`
                    : spec.label}
                </option>
              ))}
              <option value="ALL">{t("algoAll")}</option>
            </select>

            {/* Output format radiogroup (re-formats in memory without recomputing) */}
            <div
              className="hm-segmented"
              role="radiogroup"
              aria-label="Output format"
            >
              {OUTPUT_ENCODINGS.map((enc) => {
                const active = outputEncoding === enc;
                const label =
                  enc === "hex-lower"
                    ? t("formatHexLower")
                    : enc === "hex-upper"
                      ? t("formatHexUpper")
                      : enc === "base64"
                        ? t("formatBase64")
                        : t("formatBase64Url");
                return (
                  <button
                    key={enc}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`hm-segmented-btn${active ? " is-active" : ""}`}
                    onClick={() => setOutputEncoding(enc)}
                    onKeyDown={(e) =>
                      handleRadioKeyDown(
                        e,
                        OUTPUT_ENCODINGS,
                        outputEncoding,
                        setOutputEncoding,
                      )
                    }
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right: Actions & Help */}
          <div className="hm-toolbar-group">
            <button
              type="button"
              className="hm-btn hm-btn--primary"
              onClick={() => executeComputation()}
              disabled={isComputing || (sourceMode === "file" && !selectedFile)}
            >
              <Play size={13} aria-hidden="true" />
              <span>{t("actionCalculate")}</span>
            </button>

            <div className="hm-dropdown-wrap" ref={sampleMenuRef}>
              <button
                type="button"
                className="hm-btn"
                aria-expanded={sampleMenuOpen}
                aria-haspopup="menu"
                onClick={() => setSampleMenuOpen((v) => !v)}
              >
                <FileCode2 size={13} aria-hidden="true" />
                <span>{t("actionLoadSample")}</span>
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {sampleMenuOpen && (
                <div className="hm-dropdown-menu" role="menu">
                  {HMAC_SAMPLE_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      role="menuitem"
                      className="hm-dropdown-item"
                      onClick={() => handleLoadSample(preset)}
                    >
                      <span className="hm-dropdown-title">
                        {t(preset.titleKey)}
                      </span>
                      <span className="hm-dropdown-desc">
                        {t(preset.descKey)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="hm-btn"
              onClick={handleClearAll}
              disabled={isCleanInitialState}
            >
              <Eraser size={13} aria-hidden="true" />
              <span>{t("actionClear")}</span>
            </button>

            <ToolHelpButton toolId="hmac-calculator" />
          </div>
        </div>

        {/* Status / Error Banner (zero vertical space when idle) */}
        {isComputing && (
          <div className="hm-banner hm-banner--status" role="status">
            <div className="hm-banner-left">
              <span>{t("statusComputing")}</span>
            </div>
          </div>
        )}

        {outcome && !outcome.ok && (
          <div className="hm-banner hm-banner--error" role="alert">
            <div className="hm-banner-left">
              <AlertCircle size={15} aria-hidden="true" />
              <span>{renderErrorText()}</span>
            </div>
            {outcome.error.position &&
              (outcome.error.field === "key" ||
                outcome.error.field === "message") && (
                <button
                  type="button"
                  className="hm-btn hm-btn--sm hm-btn--danger"
                  onClick={handleJumpToError}
                >
                  <Crosshair size={12} aria-hidden="true" />
                  <span>
                    {t("actionJumpError", {
                      line: outcome.error.position.line,
                      column: outcome.error.position.column,
                    })}
                  </span>
                </button>
              )}
          </div>
        )}

        {outcome && outcome.ok && (
          <div className="hm-banner hm-banner--status" role="status">
            <div className="hm-banner-left">
              <CheckCircle2
                size={15}
                style={{ color: "var(--color-success)" }}
                aria-hidden="true"
              />
              <span className="hm-badge hm-badge--neutral hm-badge--mono">
                {outcome.results.length === 1
                  ? outcome.results[0].label
                  : `${outcome.results.length} algorithms`}
              </span>
              <span className="hm-badge hm-badge--neutral hm-badge--mono">
                {outcome.results.every((r) => r.backend === "web-crypto")
                  ? t("backendWebCrypto")
                  : outcome.results.every((r) => r.backend === "pure-ts")
                    ? t("backendPureTs")
                    : `${t("backendWebCrypto")} + ${t("backendPureTs")}`}
              </span>
              <span className="hm-banner-meta">
                <span>
                  {t("statusKeyMeta", {
                    bytes: formatByteSize(outcome.keyBytes),
                  })}
                </span>
                <span>·</span>
                <span>
                  {t("statusMsgMeta", {
                    bytes: formatByteSize(outcome.messageBytes),
                  })}
                </span>
                <span>·</span>
                <span>{t("statusDuration", { ms: outcome.durationMs })}</span>
              </span>
              {outcome.warnings.map((warn) => (
                <span key={warn} className="hm-badge hm-badge--warning">
                  <AlertTriangle size={12} aria-hidden="true" />
                  <span>{t(hmacWarningCodeToKey(warn))}</span>
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Dual-Pane Workspace */}
        <div className="hm-workspace">
          {/* LEFT COLUMN: Secret Key + Message / Local File */}
          <div className="hm-col">
            {/* Secret Key Panel */}
            <section className="hm-panel" aria-label={t("keyPaneTitle")}>
              <div className="hm-panel-header">
                <div className="hm-panel-title-group">
                  <KeyRound size={14} aria-hidden="true" />
                  <span className="hm-panel-title">{t("keyPaneTitle")}</span>
                  <span
                    className={`hm-badge hm-badge--mono ${
                      !keyByteBadge.valid
                        ? "hm-badge--error"
                        : keyByteBadge.bytes > 0 &&
                            keyByteBadge.bytes <
                              HMAC_TOOL_LIMITS.weakKeyThresholdBytes
                          ? "hm-badge--warning"
                          : "hm-badge--neutral"
                    }`}
                  >
                    {keyByteBadge.valid
                      ? t("keyBytesBadge", { bytes: keyByteBadge.bytes })
                      : t("keyBytesInvalid")}
                  </span>
                </div>

                <div className="hm-panel-actions">
                  <div
                    className="hm-segmented hm-segmented--panel"
                    role="radiogroup"
                    aria-label="Key encoding"
                  >
                    {INPUT_ENCODINGS.map((enc) => {
                      const active = keyEncoding === enc;
                      return (
                        <button
                          key={enc}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          tabIndex={active ? 0 : -1}
                          className={`hm-segmented-btn hm-segmented-btn--xs${
                            active ? " is-active" : ""
                          }`}
                          onClick={() => handleKeyEncodingChange(enc)}
                          onKeyDown={(e) =>
                            handleRadioKeyDown(
                              e,
                              INPUT_ENCODINGS,
                              keyEncoding,
                              handleKeyEncodingChange,
                            )
                          }
                        >
                          {enc === "utf-8"
                            ? t("encodingUtf8")
                            : enc === "hex"
                              ? t("encodingHex")
                              : t("encodingBase64")}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    className="hm-btn hm-btn--sm"
                    onClick={handleGenerateRandomKey}
                    title={t("actionGenerateKey")}
                  >
                    <Sparkles size={12} aria-hidden="true" />
                    <span>{t("actionGenerateKey")}</span>
                  </button>
                </div>
              </div>

              <div className="hm-panel-body">
                <div className="hm-key-input-wrap">
                  <input
                    ref={keyInputRef}
                    type={showKey ? "text" : "password"}
                    className="hm-input"
                    value={secretKey}
                    onChange={handleKeyChange}
                    placeholder={
                      keyEncoding === "hex"
                        ? t("keyPlaceholderHex")
                        : keyEncoding === "base64"
                          ? t("keyPlaceholderBase64")
                          : t("keyPlaceholderUtf8")
                    }
                    autoComplete="off"
                    spellCheck={false}
                    aria-label={t("keyPaneTitle")}
                  />
                  <button
                    type="button"
                    className="hm-btn hm-btn--ghost hm-btn--icon hm-key-eye-btn"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={
                      showKey ? t("actionHideKey") : t("actionShowKey")
                    }
                    title={showKey ? t("actionHideKey") : t("actionShowKey")}
                  >
                    {showKey ? (
                      <EyeOff size={14} aria-hidden="true" />
                    ) : (
                      <Eye size={14} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
            </section>

            {/* Message / File Panel */}
            {sourceMode === "text" ? (
              <section
                className="hm-panel hm-panel--grow"
                aria-label={t("messagePaneTitle")}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDropFile}
              >
                <div className="hm-panel-header">
                  <div className="hm-panel-title-group">
                    <span className="hm-panel-title">
                      {t("messagePaneTitle")}
                    </span>
                    <div
                      className="hm-segmented hm-segmented--panel"
                      role="radiogroup"
                      aria-label="Message encoding"
                    >
                      {INPUT_ENCODINGS.map((enc) => {
                        const active = messageEncoding === enc;
                        return (
                          <button
                            key={enc}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            tabIndex={active ? 0 : -1}
                            className={`hm-segmented-btn hm-segmented-btn--xs${
                              active ? " is-active" : ""
                            }`}
                            onClick={() => handleMessageEncodingChange(enc)}
                            onKeyDown={(e) =>
                              handleRadioKeyDown(
                                e,
                                INPUT_ENCODINGS,
                                messageEncoding,
                                handleMessageEncodingChange,
                              )
                            }
                          >
                            {enc === "utf-8"
                              ? t("encodingUtf8")
                              : enc === "hex"
                                ? t("encodingHex")
                                : t("encodingBase64")}
                          </button>
                        );
                      })}
                    </div>

                    {messageEncoding === "utf-8" && (
                      <div
                        className="hm-segmented hm-segmented--panel"
                        role="radiogroup"
                        aria-label="Line ending"
                      >
                        {LINE_ENDINGS.map((le) => {
                          const active = lineEnding === le;
                          return (
                            <button
                              key={le}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              tabIndex={active ? 0 : -1}
                              className={`hm-segmented-btn hm-segmented-btn--xs${
                                active ? " is-active" : ""
                              }`}
                              onClick={() => handleLineEndingChange(le)}
                              onKeyDown={(e) =>
                                handleRadioKeyDown(
                                  e,
                                  LINE_ENDINGS,
                                  lineEnding,
                                  handleLineEndingChange,
                                )
                              }
                            >
                              {le === "lf"
                                ? t("lineEndingLf")
                                : t("lineEndingCrlf")}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="hm-panel-actions">
                    <button
                      type="button"
                      className="hm-btn hm-btn--sm"
                      onClick={() => textImportInputRef.current?.click()}
                    >
                      <Upload size={12} aria-hidden="true" />
                      <span>{t("actionImportTxt")}</span>
                    </button>
                    <input
                      ref={textImportInputRef}
                      type="file"
                      accept=".txt,.json,.xml,.csv,.log,text/*"
                      hidden
                      onChange={handleTextFileInputChange}
                    />
                    <button
                      type="button"
                      className={`hm-btn hm-btn--sm${
                        inputWrap ? " hm-btn--active" : ""
                      }`}
                      aria-pressed={inputWrap}
                      onClick={() => setInputWrap((v) => !v)}
                    >
                      <WrapText size={12} aria-hidden="true" />
                      <span>{t("actionWrapToggle")}</span>
                    </button>
                  </div>
                </div>

                <div className="hm-panel-body">
                  <textarea
                    ref={messageTextareaRef}
                    className={`hm-textarea ${
                      inputWrap ? "hm-textarea--wrap" : "hm-textarea--nowrap"
                    }`}
                    value={message}
                    onChange={handleMessageChange}
                    onSelect={handleMessageSelect}
                    onKeyUp={handleMessageSelect}
                    onClick={handleMessageSelect}
                    placeholder={
                      messageEncoding === "hex"
                        ? t("messagePlaceholderHex")
                        : messageEncoding === "base64"
                          ? t("messagePlaceholderBase64")
                          : t("messagePlaceholderUtf8")
                    }
                    autoComplete="off"
                    spellCheck={false}
                    aria-label={t("messagePaneTitle")}
                  />

                  <div className="hm-panel-footer">
                    <span>
                      {t("cursorPos", {
                        line: cursorPos.line,
                        column: cursorPos.column,
                      })}
                    </span>
                    <span>
                      {messageEncoding === "utf-8"
                        ? t("metricsText", {
                            chars: messageMetrics.chars,
                            bytes: formatByteSize(messageMetrics.utf8Bytes),
                            maxSize: formatByteSize(
                              HMAC_TOOL_LIMITS.maxTextBytes,
                            ),
                            lines: messageMetrics.lines,
                          })
                        : t("metricsRaw", {
                            bytes: formatByteSize(messageMetrics.utf8Bytes),
                            maxSize: formatByteSize(
                              HMAC_TOOL_LIMITS.maxTextBytes,
                            ),
                          })}
                    </span>
                  </div>
                </div>
              </section>
            ) : (
              <section
                className="hm-panel hm-panel--grow"
                aria-label={t("filePaneTitle")}
              >
                <div className="hm-panel-header">
                  <div className="hm-panel-title-group">
                    <FileUp size={14} aria-hidden="true" />
                    <span className="hm-panel-title">{t("filePaneTitle")}</span>
                    <span className="hm-badge hm-badge--success">
                      <ShieldCheck size={12} aria-hidden="true" />
                      <span>{t("filePrivacyBadge")}</span>
                    </span>
                  </div>
                  <div className="hm-panel-actions">
                    {isComputing && (
                      <button
                        type="button"
                        className="hm-btn hm-btn--sm hm-btn--danger"
                        onClick={handleCancelFile}
                      >
                        <X size={12} aria-hidden="true" />
                        <span>{t("actionCancel")}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="hm-btn hm-btn--sm"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload size={12} aria-hidden="true" />
                      <span>
                        {selectedFile
                          ? t("actionReplaceFile")
                          : t("actionSelectFile")}
                      </span>
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      hidden
                      onChange={handleFileInputChange}
                    />
                  </div>
                </div>

                <div className="hm-panel-body">
                  {selectedFile ? (
                    <div className="hm-file-card">
                      <div className="hm-file-meta-row">
                        <span className="hm-format-label">
                          {t("fileMetaName")}
                        </span>
                        <span className="hm-file-name">
                          {selectedFile.name}
                        </span>
                      </div>
                      <div className="hm-file-meta-row">
                        <span className="hm-format-label">
                          {t("fileMetaSize")}
                        </span>
                        <span className="hm-badge hm-badge--neutral hm-badge--mono">
                          {formatByteSize(selectedFile.size)}
                        </span>
                      </div>
                      {isComputing && (
                        <>
                          <div className="hm-file-meta-row">
                            <span className="hm-format-label">
                              {t("fileProgressLabel", {
                                percent: fileProgress,
                              })}
                            </span>
                          </div>
                          <div
                            className="hm-progress-track"
                            role="progressbar"
                            aria-valuenow={fileProgress}
                            aria-valuemin={0}
                            aria-valuemax={100}
                          >
                            <div
                              className="hm-progress-bar"
                              style={{ width: `${fileProgress}%` }}
                            />
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div
                      className={`hm-dropzone${isDragging ? " is-dragging" : ""}`}
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDropFile}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          fileInputRef.current?.click();
                        }
                      }}
                    >
                      <FileUp
                        size={24}
                        style={{ color: "var(--color-text-muted)" }}
                        aria-hidden="true"
                      />
                      <span className="hm-dropzone-title">
                        {t("dropzoneTitle")}
                      </span>
                      <span className="hm-dropzone-hint">
                        {t("dropzoneHint", {
                          maxSize: formatByteSize(
                            HMAC_TOOL_LIMITS.maxFileBytes,
                          ),
                        })}
                      </span>
                    </div>
                  )}
                </div>
              </section>
            )}
          </div>

          {/* RIGHT COLUMN: Signature Output + Constant-Time Verify */}
          <div className="hm-col">
            {/* Signature Output Panel */}
            <section
              className="hm-panel hm-panel--grow"
              aria-label={t("outputPaneTitle")}
            >
              <div className="hm-panel-header">
                <div className="hm-panel-title-group">
                  <span className="hm-panel-title">{t("outputPaneTitle")}</span>
                  {singleDigest && (
                    <>
                      <span className="hm-badge hm-badge--neutral hm-badge--mono">
                        {singleDigest.bits}-bit · {singleDigest.outputBytes} B
                      </span>
                      <span
                        className={`hm-badge ${
                          singleDigest.tier === "legacy"
                            ? "hm-badge--warning"
                            : "hm-badge--success"
                        }`}
                      >
                        {singleDigest.tier === "legacy" ? (
                          <ShieldAlert size={11} aria-hidden="true" />
                        ) : (
                          <ShieldCheck size={11} aria-hidden="true" />
                        )}
                        <span>
                          {singleDigest.tier === "legacy"
                            ? t("tierLegacy")
                            : t("tierRecommended")}
                        </span>
                      </span>
                    </>
                  )}
                </div>

                <div className="hm-panel-actions">
                  <button
                    type="button"
                    className={`hm-btn hm-btn--sm${
                      outputWrap ? " hm-btn--active" : ""
                    }`}
                    aria-pressed={outputWrap}
                    onClick={() => setOutputWrap((v) => !v)}
                  >
                    <WrapText size={12} aria-hidden="true" />
                    <span>{t("actionWrapToggle")}</span>
                  </button>

                  <button
                    type="button"
                    className="hm-btn hm-btn--sm"
                    disabled={!primarySignatureValue}
                    onClick={() =>
                      void copyText(
                        primarySignatureValue,
                        singleDigest ? singleDigest.label : "HMAC",
                        "primary",
                      )
                    }
                  >
                    {copiedId === "primary" ? (
                      <Check size={12} aria-hidden="true" />
                    ) : (
                      <Copy size={12} aria-hidden="true" />
                    )}
                    <span>
                      {copiedId === "primary"
                        ? t("actionCopied")
                        : t("actionCopySignature")}
                    </span>
                  </button>

                  <button
                    type="button"
                    className="hm-btn hm-btn--sm"
                    disabled={!outcome || !outcome.ok}
                    onClick={handleExportTxt}
                  >
                    <Download size={12} aria-hidden="true" />
                    <span>{t("actionExportTxt")}</span>
                  </button>
                </div>
              </div>

              <div className="hm-panel-body">
                {!outcome || !outcome.ok ? (
                  <div className="hm-output-empty">{t("emptyOutputHint")}</div>
                ) : singleDigest ? (
                  <>
                    <div
                      className={`hm-output-box ${
                        outputWrap
                          ? "hm-output-box--wrap"
                          : "hm-output-box--nowrap"
                      }`}
                      tabIndex={0}
                      aria-label={t("outputPaneTitle")}
                    >
                      {formatHmacDigest(singleDigest, outputEncoding)}
                    </div>

                    {/* All-encoding quick copy matrix */}
                    <div className="hm-format-list">
                      {(
                        [
                          {
                            key: "hex-lower",
                            label: "hex",
                            val: singleDigest.hexLower,
                          },
                          {
                            key: "hex-upper",
                            label: "HEX",
                            val: singleDigest.hexUpper,
                          },
                          {
                            key: "base64",
                            label: "Base64",
                            val: singleDigest.base64,
                          },
                          {
                            key: "base64url",
                            label: "Base64URL",
                            val: singleDigest.base64url,
                          },
                        ] as const
                      ).map((row) => (
                        <div key={row.key} className="hm-format-row">
                          <span className="hm-format-label">{row.label}</span>
                          <span className="hm-format-val" title={row.val}>
                            {row.val}
                          </span>
                          <button
                            type="button"
                            className="hm-btn hm-btn--sm hm-btn--ghost"
                            onClick={() =>
                              void copyText(
                                row.val,
                                `${singleDigest.label} (${row.label})`,
                                `fmt-${row.key}`,
                              )
                            }
                          >
                            {copiedId === `fmt-${row.key}` ? (
                              <Check size={12} aria-hidden="true" />
                            ) : (
                              <Copy size={12} aria-hidden="true" />
                            )}
                            <span>
                              {copiedId === `fmt-${row.key}`
                                ? t("actionCopied")
                                : t("actionCopy")}
                            </span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  /* ALL algorithms comparison list */
                  <div className="hm-all-list">
                    {outcome.results.map((item) => {
                      const val = formatHmacDigest(item, outputEncoding);
                      const isMatched = verifyResult.matchedIds.includes(
                        item.id,
                      );
                      return (
                        <div
                          key={item.id}
                          className={`hm-algo-card${
                            isMatched ? " is-matched" : ""
                          }`}
                        >
                          <div className="hm-algo-card-top">
                            <div className="hm-algo-card-title">
                              <span>{item.label}</span>
                              <span className="hm-badge hm-badge--neutral hm-badge--mono">
                                {item.bits}b
                              </span>
                              <span
                                className={`hm-badge ${
                                  item.tier === "legacy"
                                    ? "hm-badge--warning"
                                    : "hm-badge--success"
                                }`}
                              >
                                {item.tier === "legacy"
                                  ? t("tierLegacy")
                                  : t("tierRecommended")}
                              </span>
                              <span className="hm-badge hm-badge--neutral hm-badge--mono">
                                {item.backend === "web-crypto"
                                  ? t("backendWebCrypto")
                                  : t("backendPureTs")}
                              </span>
                              {isMatched && (
                                <span className="hm-badge hm-badge--success">
                                  <CheckCircle2 size={11} aria-hidden="true" />
                                  <span>{t("badgeMatched")}</span>
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              className="hm-btn hm-btn--sm"
                              onClick={() =>
                                void copyText(
                                  val,
                                  item.label,
                                  `algo-${item.id}`,
                                )
                              }
                            >
                              {copiedId === `algo-${item.id}` ? (
                                <Check size={12} aria-hidden="true" />
                              ) : (
                                <Copy size={12} aria-hidden="true" />
                              )}
                              <span>
                                {copiedId === `algo-${item.id}`
                                  ? t("actionCopied")
                                  : t("actionCopy")}
                              </span>
                            </button>
                          </div>

                          <div
                            className={`hm-algo-card-val ${
                              outputWrap ? "is-wrap" : "is-nowrap"
                            }`}
                          >
                            {val}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* Constant-Time Verification Panel */}
            <section className="hm-panel" aria-label={t("verifyPaneTitle")}>
              <div className="hm-panel-header">
                <div className="hm-panel-title-group">
                  <ShieldCheck size={14} aria-hidden="true" />
                  <span className="hm-panel-title">{t("verifyPaneTitle")}</span>
                </div>
                {expectedSignature && (
                  <button
                    type="button"
                    className="hm-btn hm-btn--sm hm-btn--ghost"
                    onClick={() => setExpectedSignature("")}
                    aria-label={t("actionClearVerify")}
                  >
                    <X size={12} aria-hidden="true" />
                  </button>
                )}
              </div>

              <div className="hm-panel-body">
                <textarea
                  className="hm-textarea hm-textarea--sm hm-textarea--wrap"
                  value={expectedSignature}
                  onChange={(e) => setExpectedSignature(e.target.value)}
                  placeholder={t("verifyPlaceholder")}
                  autoComplete="off"
                  spellCheck={false}
                  aria-label={t("verifyPaneTitle")}
                />

                <div className="hm-verify-status" role="status">
                  {verifyResult.status === "match" && (
                    <span className="hm-badge hm-badge--success">
                      <CheckCircle2 size={12} aria-hidden="true" />
                      <span>
                        {outcome && outcome.ok && outcome.results.length > 1
                          ? t("verifyMatchWithAlgos", {
                              algorithms: verifyResult.matchedIds.join(", "),
                            })
                          : t("verifyMatch")}
                      </span>
                    </span>
                  )}

                  {verifyResult.status === "mismatch" && (
                    <span className="hm-badge hm-badge--error">
                      <XCircle size={12} aria-hidden="true" />
                      <span>{t("verifyMismatch")}</span>
                    </span>
                  )}

                  {verifyResult.status === "invalid" && (
                    <span className="hm-badge hm-badge--warning">
                      <AlertTriangle size={12} aria-hidden="true" />
                      <span>{t("verifyInvalid")}</span>
                    </span>
                  )}

                  {verifyResult.status !== "idle" &&
                    verifyResult.strippedPrefix && (
                      <span className="hm-badge hm-badge--neutral hm-badge--mono">
                        {t("verifyPrefixNote", {
                          prefix: verifyResult.strippedPrefix,
                        })}
                      </span>
                    )}
                </div>
              </div>
            </section>
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
}
