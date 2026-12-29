/**
 * @file T-40 File Checksum Verification workbench page (FEAT-T-40).
 *
 * Architecture & privacy guarantees:
 * - 100% pure local browser in-memory execution via `src/utils/fileChecksum/`
 *   (same-origin Vite Web Worker streaming with O(2 MiB) constant memory).
 * - ZERO file uploads, ZERO third-party API calls, ZERO console logging,
 *   ZERO browser persistent storage writes.
 * - Content-First layout: no large heading, single-row compact toolbar (<= 44px),
 *   roving-tabindex radiogroups, fixed font-weight 400, tabular-nums,
 *   scrollbar-gutter: stable, light/dark mode, ToolHelpButton, Sticky Footer safe.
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
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eraser,
  FileCheck2,
  FileUp,
  Files,
  Play,
  ShieldAlert,
  Square,
  Trash2,
  Upload,
  XCircle,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  CHECKSUM_ALGORITHMS,
  DEFAULT_CHECKSUM_ALGORITHMS,
  DEFAULT_OUTPUT_FORMAT,
  FILE_CHECKSUM_LIMITS,
  compareTwoFileDigests,
  formatBatchReportCsv,
  formatBatchReportJson,
  formatChecksumDigest,
  formatGnuChecksums,
  formatSingleFileAllDigests,
  formatSingleFileGnuChecksum,
  getChecksumAlgorithmSpec,
  parseChecksumManifest,
  parseExpectedHash,
  reconcileBatchManifest,
  verifySingleFileExpected,
  type BatchComputeOutcome,
  type BatchFileInput,
  type BatchVerifyRowStatus,
  type ChecksumOutputFormat,
  type ChecksumProgressInfo,
  type FileChecksumError,
  type HashAlgorithmId,
  type SingleFileChecksumOutcome,
} from "../../utils/fileChecksum/index.ts";
import {
  errorCodeToKey,
  expectedReasonToKey,
  manifestLineErrorToKey,
  useFileChecksumTranslation,
} from "./i18n";
import { FileChecksumTaskController } from "./taskController";
import "./file-checksum.css";

type WorkbenchMode = "single" | "batch";
type BatchFilter = "ALL" | BatchVerifyRowStatus;

const WORKBENCH_MODES: readonly WorkbenchMode[] = ["single", "batch"];
const OUTPUT_FORMATS: readonly ChecksumOutputFormat[] = [
  "hex-lower",
  "hex-upper",
  "base64",
  "sri",
];

function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatSpeed(bytesPerSec: number): string {
  if (bytesPerSec <= 0) return "0 MB/s";
  return `${(bytesPerSec / (1024 * 1024)).toFixed(1)} MB/s`;
}

function formatTimestamp(ms: number): string {
  if (!ms) return "—";
  try {
    return new Date(ms).toLocaleString();
  } catch {
    return "—";
  }
}

interface QueuedBatchFile {
  id: string;
  file: File;
  name: string;
  relativePath: string;
}

export default function FileChecksumPage() {
  const copy = useCatalogTranslation();
  const { t } = useFileChecksumTranslation();
  const { resolvedTheme } = useTheme();

  // Top-level workbench state (starts completely clean, zero persistence)
  const [mode, setMode] = useState<WorkbenchMode>("single");
  const [selectedAlgorithms, setSelectedAlgorithms] = useState<
    HashAlgorithmId[]
  >([...DEFAULT_CHECKSUM_ALGORITHMS]);
  const [batchAlgorithm, setBatchAlgorithm] =
    useState<HashAlgorithmId>("SHA-256");
  const [outputFormat, setOutputFormat] = useState<ChecksumOutputFormat>(
    DEFAULT_OUTPUT_FORMAT,
  );

  // Single file mode state
  const [primaryFile, setPrimaryFile] = useState<File | null>(null);
  const [singleOutcome, setSingleOutcome] =
    useState<SingleFileChecksumOutcome | null>(null);
  const [expectedInput, setExpectedInput] = useState("");
  const [showSecondFile, setShowSecondFile] = useState(false);
  const [secondFile, setSecondFile] = useState<File | null>(null);
  const [secondOutcome, setSecondOutcome] =
    useState<SingleFileChecksumOutcome | null>(null);
  const [isDraggingPrimary, setIsDraggingPrimary] = useState(false);
  const [isDraggingSecond, setIsDraggingSecond] = useState(false);

  // Batch manifest mode state
  const [batchFiles, setBatchFiles] = useState<QueuedBatchFile[]>([]);
  const [manifestText, setManifestText] = useState("");
  const [batchOutcome, setBatchOutcome] = useState<BatchComputeOutcome | null>(
    null,
  );
  const [batchFilter, setBatchFilter] = useState<BatchFilter>("ALL");
  const [isDraggingBatch, setIsDraggingBatch] = useState(false);

  // Shared execution state
  const [isComputing, setIsComputing] = useState(false);
  const [progress, setProgress] = useState<ChecksumProgressInfo | null>(null);
  const [abortedNotice, setAbortedNotice] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [primaryController] = useState(() => new FileChecksumTaskController());
  const [secondController] = useState(() => new FileChecksumTaskController());
  const primaryInputRef = useRef<HTMLInputElement | null>(null);
  const secondInputRef = useRef<HTMLInputElement | null>(null);
  const batchInputRef = useRef<HTMLInputElement | null>(null);
  const manifestInputRef = useRef<HTMLInputElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileSeqRef = useRef(0);

  // Cleanup active workers and timers on unmount
  useEffect(() => {
    return () => {
      primaryController.dispose();
      secondController.dispose();
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, [primaryController, secondController]);

  // Deferred parsing of manifest text so large manifests never stutter typing
  const deferredManifestText = useDeferredValue(manifestText);
  const manifestParse = useMemo(
    () => parseChecksumManifest(deferredManifestText),
    [deferredManifestText],
  );

  // Expected hash live parse & verification for single file mode
  const expectedParse = useMemo(
    () => parseExpectedHash(expectedInput),
    [expectedInput],
  );

  const singleVerify = useMemo(() => {
    if (!singleOutcome || !singleOutcome.ok) {
      return verifySingleFileExpected(expectedInput, []);
    }
    return verifySingleFileExpected(expectedInput, singleOutcome.data.digests);
  }, [expectedInput, singleOutcome]);

  const dualFileCompare = useMemo(() => {
    if (!showSecondFile || !singleOutcome?.ok || !secondOutcome?.ok) {
      return {
        status: "idle" as const,
        comparedAlgorithms: [],
        mismatchedAlgorithms: [],
      };
    }
    return compareTwoFileDigests(
      singleOutcome.data.digests,
      secondOutcome.data.digests,
    );
  }, [showSecondFile, singleOutcome, secondOutcome]);

  // Batch reconciliation report
  const batchReport = useMemo(() => {
    if (!batchOutcome || !batchOutcome.ok) return null;
    const entries = manifestParse.ok ? manifestParse.entries : [];
    return reconcileBatchManifest(batchOutcome.items, entries, batchAlgorithm);
  }, [batchOutcome, manifestParse, batchAlgorithm]);

  const filteredBatchRows = useMemo(() => {
    if (!batchReport) return [];
    if (batchFilter === "ALL") return batchReport.rows;
    return batchReport.rows.filter((r) => r.status === batchFilter);
  }, [batchReport, batchFilter]);

  const hasWeakAlgorithmSelected = useMemo(() => {
    const activeList =
      mode === "single" ? selectedAlgorithms : [batchAlgorithm];
    return activeList.some(
      (id) => getChecksumAlgorithmSpec(id).tier !== "recommended",
    );
  }, [mode, selectedAlgorithms, batchAlgorithm]);

  const batchTotalBytes = useMemo(
    () => batchFiles.reduce((acc, f) => acc + f.file.size, 0),
    [batchFiles],
  );

  const formatErrorMessage = useCallback(
    (err: FileChecksumError): string => {
      const key = errorCodeToKey(err.code);
      return t(key, {
        max: err.maxBytes ? formatBytes(err.maxBytes) : (err.maxFiles ?? ""),
        actual: err.actualBytes
          ? formatBytes(err.actualBytes)
          : (err.actualFiles ?? ""),
      });
    },
    [t],
  );

  // Stop active work cleanly
  const handleCancel = useCallback(() => {
    primaryController.invalidate();
    secondController.invalidate();
    setIsComputing(false);
    setProgress(null);
    setAbortedNotice(true);
  }, [primaryController, secondController]);

  // Trigger Single File computation (optionally with specific algorithms)
  const runSingleCalculation = useCallback(
    (
      fileOverride?: File | null,
      algosOverride?: HashAlgorithmId[],
      secondOverride?: File | null,
    ) => {
      const targetFile =
        fileOverride !== undefined ? fileOverride : primaryFile;
      const targetAlgos = algosOverride ?? selectedAlgorithms;
      const targetSecond =
        secondOverride !== undefined ? secondOverride : secondFile;

      setAbortedNotice(false);
      if (!targetFile) {
        setSingleOutcome({ ok: false, error: { code: "NO_FILE_SELECTED" } });
        return;
      }
      if (targetAlgos.length === 0) {
        setSingleOutcome({
          ok: false,
          error: { code: "NO_ALGORITHM_SELECTED" },
        });
        return;
      }

      setSingleOutcome(null);
      setSecondOutcome(null);
      setIsComputing(true);
      setProgress({
        processedBytes: 0,
        totalBytes: targetFile.size,
        percent: 0,
        speedBytesPerSec: 0,
        currentFileIndex: 0,
        totalFiles: targetSecond && showSecondFile ? 2 : 1,
        currentFileName: targetFile.name,
      });

      primaryController.runSingleFile(targetFile, {
        algorithms: targetAlgos,
        onProgress: (_tid, info) => {
          setProgress(info);
        },
        onComplete: (_tid, outcome) => {
          setSingleOutcome(outcome);
          if (outcome.ok && showSecondFile && targetSecond) {
            secondController.runSingleFile(targetSecond, {
              algorithms: targetAlgos,
              onProgress: (_tid2, info2) => {
                setProgress({
                  ...info2,
                  currentFileIndex: 1,
                  totalFiles: 2,
                });
              },
              onComplete: (_tid2, outcome2) => {
                setSecondOutcome(outcome2);
                setIsComputing(false);
                setProgress(null);
              },
            });
          } else {
            setIsComputing(false);
            setProgress(null);
          }
        },
      });
    },
    [
      primaryFile,
      selectedAlgorithms,
      secondFile,
      showSecondFile,
      primaryController,
      secondController,
    ],
  );

  // Trigger Batch Manifest computation
  const runBatchCalculation = useCallback(() => {
    setAbortedNotice(false);
    if (batchFiles.length === 0) {
      setBatchOutcome({ ok: false, error: { code: "NO_FILE_SELECTED" } });
      return;
    }

    // Build per-file algorithm requirements: always include batchAlgorithm, plus
    // any explicit algorithms referenced in the manifest so BSD mixed manifests work seamlessly.
    const manifestAlgos = new Set<HashAlgorithmId>([batchAlgorithm]);
    if (manifestParse.ok) {
      for (const entry of manifestParse.entries) {
        manifestAlgos.add(entry.algorithm);
      }
    }
    const algosToCompute = Array.from(manifestAlgos);

    const inputs: BatchFileInput[] = batchFiles.map((item) => ({
      id: item.id,
      file: item.file,
      name: item.name,
      relativePath: item.relativePath,
    }));

    setBatchOutcome(null);
    setBatchFilter("ALL");
    setIsComputing(true);
    setProgress({
      processedBytes: 0,
      totalBytes: batchTotalBytes,
      percent: 0,
      speedBytesPerSec: 0,
      currentFileIndex: 0,
      totalFiles: inputs.length,
      currentFileName: inputs[0]?.name ?? "",
    });

    primaryController.runBatchFiles(inputs, {
      algorithms: algosToCompute,
      onProgress: (_tid, info) => {
        setProgress(info);
      },
      onComplete: (_tid, outcome) => {
        setBatchOutcome(outcome);
        setIsComputing(false);
        setProgress(null);
      },
    });
  }, [
    batchFiles,
    batchAlgorithm,
    manifestParse,
    batchTotalBytes,
    primaryController,
  ]);

  const handleComputeClick = useCallback(() => {
    if (isComputing) {
      handleCancel();
      return;
    }
    if (mode === "single") {
      runSingleCalculation();
    } else {
      runBatchCalculation();
    }
  }, [
    isComputing,
    handleCancel,
    mode,
    runSingleCalculation,
    runBatchCalculation,
  ]);

  // Keyboard shortcuts (IME-safe): Ctrl/Cmd + Enter computes, Escape cancels running task
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        if (!isComputing) {
          if (mode === "single") {
            if (primaryFile) runSingleCalculation();
          } else if (batchFiles.length > 0) {
            runBatchCalculation();
          }
        }
      } else if (e.key === "Escape" && isComputing) {
        e.preventDefault();
        handleCancel();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isComputing,
    mode,
    primaryFile,
    batchFiles.length,
    runSingleCalculation,
    runBatchCalculation,
    handleCancel,
  ]);

  // Mode switch invalidates in-flight tasks
  const handleModeChange = useCallback(
    (nextMode: WorkbenchMode) => {
      if (nextMode === mode) return;
      primaryController.invalidate();
      secondController.invalidate();
      setIsComputing(false);
      setProgress(null);
      setAbortedNotice(false);
      setMode(nextMode);
    },
    [mode, primaryController, secondController],
  );

  // Roving tabindex keyboard handler for radiogroups
  const handleRadioGroupKeyDown = <T extends string>(
    e: ReactKeyboardEvent<HTMLDivElement>,
    items: readonly T[],
    current: T,
    onChange: (next: T) => void,
  ) => {
    const idx = items.indexOf(current);
    let nextIdx = -1;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      nextIdx = (idx + 1) % items.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      nextIdx = (idx - 1 + items.length) % items.length;
    } else if (e.key === "Home") {
      nextIdx = 0;
    } else if (e.key === "End") {
      nextIdx = items.length - 1;
    }
    if (nextIdx >= 0) {
      e.preventDefault();
      onChange(items[nextIdx]);
    }
  };

  // Algorithm multi-select toggle in Single File mode
  const handleToggleAlgorithm = useCallback(
    (id: HashAlgorithmId) => {
      primaryController.invalidate();
      secondController.invalidate();
      setIsComputing(false);
      setProgress(null);
      setAbortedNotice(false);
      setSingleOutcome(null);
      setSecondOutcome(null);

      setSelectedAlgorithms((prev) => {
        if (prev.includes(id)) {
          if (prev.length === 1) return prev; // Keep at least 1 selected
          return prev.filter((item) => item !== id);
        }
        return CHECKSUM_ALGORITHMS.map((a) => a.id).filter(
          (aid) => prev.includes(aid) || aid === id,
        );
      });
    },
    [primaryController, secondController],
  );

  // One-click compute missing inferred algorithm from expected hash
  const handleComputeMissingAlgo = useCallback(
    (algo: HashAlgorithmId) => {
      const nextAlgos = CHECKSUM_ALGORITHMS.map((a) => a.id).filter(
        (aid) => selectedAlgorithms.includes(aid) || aid === algo,
      );
      setSelectedAlgorithms(nextAlgos);
      if (primaryFile) {
        runSingleCalculation(primaryFile, nextAlgos);
      }
    },
    [selectedAlgorithms, primaryFile, runSingleCalculation],
  );

  // Single file selection / drop
  const handleSelectPrimaryFile = useCallback(
    (file: File | null) => {
      primaryController.invalidate();
      secondController.invalidate();
      setIsComputing(false);
      setProgress(null);
      setAbortedNotice(false);
      setSingleOutcome(null);
      setPrimaryFile(file);
    },
    [primaryController, secondController],
  );

  const handleSelectSecondFile = useCallback(
    (file: File | null) => {
      secondController.invalidate();
      setSecondOutcome(null);
      setSecondFile(file);
    },
    [secondController],
  );

  const handlePrimaryDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingPrimary(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleSelectPrimaryFile(file);
  };

  const handleSecondDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingSecond(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleSelectSecondFile(file);
  };

  // Batch files selection / drop
  const appendBatchFiles = useCallback(
    (fileList: FileList | File[]) => {
      const arr = Array.from(fileList);
      if (arr.length === 0) return;
      primaryController.invalidate();
      setIsComputing(false);
      setProgress(null);
      setAbortedNotice(false);
      setBatchOutcome(null);

      setBatchFiles((prev) => {
        const additions: QueuedBatchFile[] = arr.map((f) => {
          fileSeqRef.current += 1;
          const rel =
            "webkitRelativePath" in f &&
            typeof (f as File & { webkitRelativePath?: string })
              .webkitRelativePath === "string" &&
            (f as File & { webkitRelativePath?: string }).webkitRelativePath
              ? (f as File & { webkitRelativePath: string }).webkitRelativePath
              : f.name;
          return {
            id: `f-${fileSeqRef.current}`,
            file: f,
            name: f.name,
            relativePath: rel,
          };
        });
        return [...prev, ...additions];
      });
    },
    [primaryController],
  );

  const handleRemoveBatchFile = useCallback(
    (id: string) => {
      primaryController.invalidate();
      setIsComputing(false);
      setProgress(null);
      setBatchOutcome(null);
      setBatchFiles((prev) => prev.filter((item) => item.id !== id));
    },
    [primaryController],
  );

  const handleBatchDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDraggingBatch(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      appendBatchFiles(e.dataTransfer.files);
    }
  };

  // Pure in-memory manifest file import
  const handleManifestFileImport = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > FILE_CHECKSUM_LIMITS.maxManifestBytes) {
      toast.error(t("err.MANIFEST_TOO_LARGE"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setManifestText(reader.result);
        toast.success(t("toast.manifestLoaded"));
      }
    };
    reader.onerror = () => {
      toast.error(t("toast.manifestReadFailed"));
    };
    reader.readAsText(file, "utf-8");
  };

  // Clipboard helper
  const copyToClipboard = useCallback(
    async (text: string, id: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedId(id);
        if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
        copyTimerRef.current = setTimeout(() => setCopiedId(null), 1600);
        toast.success(t("toast.copied"));
      } catch {
        toast.error(t("toast.copyFailed"));
      }
    },
    [t],
  );

  // Pure-memory Blob download with immediate URL.revokeObjectURL
  const downloadTextFile = useCallback(
    (content: string, fileName: string, mime = "text/plain;charset=utf-8") => {
      const blob = new Blob([content], { type: mime });
      const url = URL.createObjectURL(blob);
      try {
        const a = document.createElement("a");
        a.href = url;
        a.download = fileName;
        a.rel = "noopener";
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        toast.success(t("toast.exported", { name: fileName }));
      } finally {
        URL.revokeObjectURL(url);
      }
    },
    [t],
  );

  // Anti-misdisable Clear rule: disabled ONLY when completely clean initial state
  const isCleanInitialState = useMemo(() => {
    const defaultAlgos =
      selectedAlgorithms.length === DEFAULT_CHECKSUM_ALGORITHMS.length &&
      selectedAlgorithms[0] === DEFAULT_CHECKSUM_ALGORITHMS[0];
    return (
      !isComputing &&
      !abortedNotice &&
      mode === "single" &&
      defaultAlgos &&
      batchAlgorithm === "SHA-256" &&
      outputFormat === DEFAULT_OUTPUT_FORMAT &&
      primaryFile === null &&
      singleOutcome === null &&
      expectedInput === "" &&
      !showSecondFile &&
      secondFile === null &&
      secondOutcome === null &&
      batchFiles.length === 0 &&
      manifestText === "" &&
      batchOutcome === null &&
      batchFilter === "ALL"
    );
  }, [
    isComputing,
    abortedNotice,
    mode,
    selectedAlgorithms,
    batchAlgorithm,
    outputFormat,
    primaryFile,
    singleOutcome,
    expectedInput,
    showSecondFile,
    secondFile,
    secondOutcome,
    batchFiles.length,
    manifestText,
    batchOutcome,
    batchFilter,
  ]);

  const handleClearAll = useCallback(() => {
    primaryController.invalidate();
    secondController.invalidate();
    setIsComputing(false);
    setProgress(null);
    setAbortedNotice(false);
    setMode("single");
    setSelectedAlgorithms([...DEFAULT_CHECKSUM_ALGORITHMS]);
    setBatchAlgorithm("SHA-256");
    setOutputFormat(DEFAULT_OUTPUT_FORMAT);
    setPrimaryFile(null);
    setSingleOutcome(null);
    setExpectedInput("");
    setShowSecondFile(false);
    setSecondFile(null);
    setSecondOutcome(null);
    setBatchFiles([]);
    setManifestText("");
    setBatchOutcome(null);
    setBatchFilter("ALL");
    if (primaryInputRef.current) primaryInputRef.current.value = "";
    if (secondInputRef.current) secondInputRef.current.value = "";
    if (batchInputRef.current) batchInputRef.current.value = "";
  }, [primaryController, secondController]);

  // Export handlers
  const handleExportSingleChecksum = useCallback(() => {
    if (!singleOutcome?.ok) return;
    const exported = formatSingleFileGnuChecksum(
      singleOutcome.data.digests,
      singleOutcome.data.fileName,
      selectedAlgorithms[0] ?? "SHA-256",
    );
    if (!exported) return;
    downloadTextFile(exported.content, exported.downloadName);
  }, [singleOutcome, selectedAlgorithms, downloadTextFile]);

  const handleExportBatchGnu = useCallback(() => {
    if (!batchOutcome?.ok) return;
    const content = formatGnuChecksums(batchOutcome.items, batchAlgorithm);
    if (!content) return;
    const spec = getChecksumAlgorithmSpec(batchAlgorithm);
    downloadTextFile(content, spec.gnuSumsFilename);
  }, [batchOutcome, batchAlgorithm, downloadTextFile]);

  const handleExportBatchJson = useCallback(() => {
    if (!batchReport) return;
    downloadTextFile(
      formatBatchReportJson(batchReport),
      "checksum-report.json",
      "application/json;charset=utf-8",
    );
  }, [batchReport, downloadTextFile]);

  const handleExportBatchCsv = useCallback(() => {
    if (!batchReport) return;
    downloadTextFile(
      formatBatchReportCsv(batchReport),
      "checksum-report.csv",
      "text/csv;charset=utf-8",
    );
  }, [batchReport, downloadTextFile]);

  const handleCopyBatchSummary = useCallback(() => {
    if (!batchReport) return;
    const lines = batchReport.rows.map(
      (r) =>
        `[${r.status}] ${r.fileName} (${r.algorithm ?? "-"}) ${r.actualHexLower ?? "-"}`,
    );
    void copyToClipboard(lines.join("\n"), "batch-summary");
  }, [batchReport, copyToClipboard]);

  // Determine active top-level error (if any)
  const activeError: FileChecksumError | null =
    mode === "single"
      ? singleOutcome && !singleOutcome.ok
        ? singleOutcome.error
        : secondOutcome && !secondOutcome.ok
          ? secondOutcome.error
          : null
      : batchOutcome && !batchOutcome.ok
        ? batchOutcome.error
        : !manifestParse.ok
          ? manifestParse.error
          : null;

  return (
    <ToolPageLayout
      title={copy.tool("file-checksum", "name")}
      description={copy.tool("file-checksum", "description")}
      className="fc-page"
    >
      <Toaster
        position="bottom-right"
        theme={resolvedTheme === "dark" ? "dark" : "light"}
      />

      <div className="fc-shell">
        {/* Top single-row compact toolbar (<= 44px desktop) */}
        <div className="fc-toolbar">
          <div className="fc-toolbar-group">
            {/* Mode radiogroup */}
            <div
              className="fc-segmented"
              role="radiogroup"
              aria-label={t("mode.groupLabel")}
              onKeyDown={(e) =>
                handleRadioGroupKeyDown(
                  e,
                  WORKBENCH_MODES,
                  mode,
                  handleModeChange,
                )
              }
            >
              <button
                type="button"
                role="radio"
                aria-checked={mode === "single"}
                tabIndex={mode === "single" ? 0 : -1}
                className={`fc-segmented-btn${mode === "single" ? " is-active" : ""}`}
                onClick={() => handleModeChange("single")}
              >
                <FileCheck2 size={13} aria-hidden="true" />
                {t("mode.single")}
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={mode === "batch"}
                tabIndex={mode === "batch" ? 0 : -1}
                className={`fc-segmented-btn${mode === "batch" ? " is-active" : ""}`}
                onClick={() => handleModeChange("batch")}
              >
                <Files size={13} aria-hidden="true" />
                {t("mode.batch")}
              </button>
            </div>

            <span className="fc-toolbar-divider" aria-hidden="true" />

            {/* Algorithm selection */}
            {mode === "single" ? (
              <div
                className="fc-algo-chips"
                role="group"
                aria-label={t("algo.groupLabel")}
              >
                {CHECKSUM_ALGORITHMS.map((algo) => {
                  const selected = selectedAlgorithms.includes(algo.id);
                  const isWeak = algo.tier !== "recommended";
                  return (
                    <button
                      key={algo.id}
                      type="button"
                      aria-pressed={selected}
                      className={`fc-chip${selected ? " is-selected" : ""}${isWeak ? " is-weak" : ""}`}
                      onClick={() => handleToggleAlgorithm(algo.id)}
                      title={`${algo.label} (${algo.bits}-bit)`}
                    >
                      {algo.label}
                    </button>
                  );
                })}
              </div>
            ) : (
              <select
                className="fc-select"
                aria-label={t("algo.batchLabel")}
                value={batchAlgorithm}
                onChange={(e) => {
                  primaryController.invalidate();
                  setIsComputing(false);
                  setProgress(null);
                  setBatchOutcome(null);
                  setBatchAlgorithm(e.target.value as HashAlgorithmId);
                }}
              >
                {CHECKSUM_ALGORITHMS.map((algo) => (
                  <option key={algo.id} value={algo.id}>
                    {algo.label}
                  </option>
                ))}
              </select>
            )}

            {mode === "single" && (
              <>
                <span className="fc-toolbar-divider" aria-hidden="true" />
                <div
                  className="fc-segmented"
                  role="radiogroup"
                  aria-label={t("format.groupLabel")}
                  onKeyDown={(e) =>
                    handleRadioGroupKeyDown(
                      e,
                      OUTPUT_FORMATS,
                      outputFormat,
                      setOutputFormat,
                    )
                  }
                >
                  {(
                    [
                      ["hex-lower", t("format.hexLower")],
                      ["hex-upper", t("format.hexUpper")],
                      ["base64", t("format.base64")],
                      ["sri", t("format.sri")],
                    ] as const
                  ).map(([fmt, label]) => (
                    <button
                      key={fmt}
                      type="button"
                      role="radio"
                      aria-checked={outputFormat === fmt}
                      tabIndex={outputFormat === fmt ? 0 : -1}
                      className={`fc-segmented-btn${outputFormat === fmt ? " is-active" : ""}`}
                      onClick={() => setOutputFormat(fmt)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="fc-toolbar-group">
            <button
              type="button"
              className={`fc-btn ${isComputing ? "fc-btn--danger" : "fc-btn--primary"}`}
              onClick={handleComputeClick}
              disabled={
                !isComputing &&
                (mode === "single" ? !primaryFile : batchFiles.length === 0)
              }
            >
              {isComputing ? (
                <>
                  <Square size={12} aria-hidden="true" />
                  {t("action.cancel")}
                </>
              ) : (
                <>
                  <Play size={12} aria-hidden="true" />
                  {t("action.compute")}
                </>
              )}
            </button>

            <button
              type="button"
              className="fc-btn fc-btn--ghost"
              onClick={handleClearAll}
              disabled={isCleanInitialState}
            >
              <Eraser size={13} aria-hidden="true" />
              {t("action.clear")}
            </button>

            <ToolHelpButton toolId="file-checksum" />
          </div>
        </div>

        {/* Dynamic status / progress / error banner (zero idle footprint) */}
        {isComputing && progress && (
          <div className="fc-banner fc-banner--status" role="status">
            <div className="fc-progress-inline">
              <span className="fc-mono-meta">
                {t("banner.computing", {
                  name: progress.currentFileName,
                  index: progress.currentFileIndex + 1,
                  total: progress.totalFiles,
                })}
              </span>
              <div className="fc-progress-track" aria-hidden="true">
                <div
                  className="fc-progress-bar"
                  style={{ width: `${progress.percent}%` }}
                />
              </div>
              <span className="fc-mono-meta">
                {progress.percent}% · {formatBytes(progress.processedBytes)} /{" "}
                {formatBytes(progress.totalBytes)} ·{" "}
                {formatSpeed(progress.speedBytesPerSec)}
              </span>
              <button
                type="button"
                className="fc-btn fc-btn--danger fc-btn--xs"
                onClick={handleCancel}
              >
                {t("action.cancel")}
              </button>
            </div>
          </div>
        )}

        {!isComputing && activeError && (
          <div className="fc-banner fc-banner--error" role="alert">
            <div className="fc-banner-left">
              <AlertCircle size={15} aria-hidden="true" />
              <span>{formatErrorMessage(activeError)}</span>
            </div>
          </div>
        )}

        {!isComputing && abortedNotice && !activeError && (
          <div className="fc-banner fc-banner--warning" role="status">
            <div className="fc-banner-left">
              <AlertTriangle size={14} aria-hidden="true" />
              <span>{t("banner.aborted")}</span>
            </div>
          </div>
        )}

        {/* Single File Verification Summary Banner */}
        {!isComputing &&
          mode === "single" &&
          singleOutcome?.ok &&
          !activeError && (
            <div
              className={`fc-banner ${
                singleVerify.status === "matched"
                  ? "fc-banner--success"
                  : singleVerify.status === "mismatched" ||
                      singleVerify.status === "invalid-format"
                    ? "fc-banner--error"
                    : singleVerify.status === "algorithm-missing"
                      ? "fc-banner--warning"
                      : "fc-banner--status"
              }`}
              role="status"
            >
              <div className="fc-banner-left">
                {singleVerify.status === "matched" && (
                  <>
                    <CheckCircle2 size={15} aria-hidden="true" />
                    <span>
                      {t("verify.matched", {
                        algo: singleVerify.matchedAlgorithm ?? "",
                      })}
                    </span>
                  </>
                )}
                {singleVerify.status === "mismatched" && (
                  <>
                    <XCircle size={15} aria-hidden="true" />
                    <span>{t("verify.mismatched")}</span>
                  </>
                )}
                {singleVerify.status === "invalid-format" && (
                  <>
                    <AlertCircle size={15} aria-hidden="true" />
                    <span>
                      {singleVerify.invalidReason
                        ? t(expectedReasonToKey(singleVerify.invalidReason), {
                            actual: singleVerify.actualHexLength ?? 0,
                            expected: singleVerify.expectedHexLength ?? 0,
                            algo: singleVerify.explicitAlgorithm ?? "",
                          })
                        : t("verify.invalidFormat")}
                    </span>
                  </>
                )}
                {singleVerify.status === "algorithm-missing" && (
                  <>
                    <AlertTriangle size={15} aria-hidden="true" />
                    <span>
                      {t("verify.algoMissing", {
                        algo: singleVerify.missingAlgorithms.join(" / "),
                      })}
                    </span>
                    {singleVerify.missingAlgorithms[0] && (
                      <button
                        type="button"
                        className="fc-btn fc-btn--xs"
                        onClick={() =>
                          handleComputeMissingAlgo(
                            singleVerify.missingAlgorithms[0],
                          )
                        }
                      >
                        {t("action.computeMissingAlgo", {
                          algo: singleVerify.missingAlgorithms[0],
                        })}
                      </button>
                    )}
                  </>
                )}
                {singleVerify.status === "idle" && (
                  <>
                    <CheckCircle2 size={14} aria-hidden="true" />
                    <span>
                      {t("banner.computedSingle", {
                        count: singleOutcome.data.digests.length,
                        size: formatBytes(singleOutcome.data.fileSize),
                        ms: singleOutcome.data.durationMs,
                      })}
                    </span>
                  </>
                )}

                {dualFileCompare.status === "identical" && (
                  <span className="fc-badge fc-badge--success">
                    <CheckCircle2 size={12} aria-hidden="true" />
                    {t("single.secondIdentical", {
                      algos: dualFileCompare.comparedAlgorithms.join(", "),
                    })}
                  </span>
                )}
                {dualFileCompare.status === "different" && (
                  <span className="fc-badge fc-badge--error">
                    <XCircle size={12} aria-hidden="true" />
                    {t("single.secondDifferent", {
                      algos: dualFileCompare.mismatchedAlgorithms.join(", "),
                    })}
                  </span>
                )}
              </div>

              <div className="fc-banner-right">
                <span className="fc-badge fc-badge--neutral fc-badge--mono">
                  {singleOutcome.data.usedStreaming
                    ? t("banner.fallbackNote")
                    : t("banner.webCryptoNote")}
                </span>
                <span className="fc-mono-meta">
                  {formatBytes(singleOutcome.data.fileSize)} ·{" "}
                  {singleOutcome.data.durationMs} ms
                </span>
              </div>
            </div>
          )}

        {/* Batch Verification Summary Banner */}
        {!isComputing && mode === "batch" && batchReport && !activeError && (
          <div className="fc-banner fc-banner--status" role="status">
            <div className="fc-banner-left">
              <button
                type="button"
                className={`fc-badge fc-badge--success fc-badge-btn${batchFilter === "PASS" ? " is-active" : ""}`}
                onClick={() =>
                  setBatchFilter((f) => (f === "PASS" ? "ALL" : "PASS"))
                }
              >
                {t("batch.filterPass")} {batchReport.summary.pass}
              </button>
              <button
                type="button"
                className={`fc-badge fc-badge--error fc-badge-btn${batchFilter === "FAIL" ? " is-active" : ""}`}
                onClick={() =>
                  setBatchFilter((f) => (f === "FAIL" ? "ALL" : "FAIL"))
                }
              >
                {t("batch.filterFail")} {batchReport.summary.fail}
              </button>
              <button
                type="button"
                className={`fc-badge fc-badge--warning fc-badge-btn${batchFilter === "MISSING_FILE" ? " is-active" : ""}`}
                onClick={() =>
                  setBatchFilter((f) =>
                    f === "MISSING_FILE" ? "ALL" : "MISSING_FILE",
                  )
                }
              >
                {t("batch.filterMissing")} {batchReport.summary.missing}
              </button>
              <button
                type="button"
                className={`fc-badge fc-badge--neutral fc-badge-btn${batchFilter === "UNLISTED_FILE" ? " is-active" : ""}`}
                onClick={() =>
                  setBatchFilter((f) =>
                    f === "UNLISTED_FILE" ? "ALL" : "UNLISTED_FILE",
                  )
                }
              >
                {t("batch.filterUnlisted")} {batchReport.summary.unlisted}
              </button>
              {batchReport.summary.error > 0 && (
                <button
                  type="button"
                  className={`fc-badge fc-badge--error fc-badge-btn${batchFilter === "ERROR" ? " is-active" : ""}`}
                  onClick={() =>
                    setBatchFilter((f) => (f === "ERROR" ? "ALL" : "ERROR"))
                  }
                >
                  {t("batch.filterError")} {batchReport.summary.error}
                </button>
              )}
              {batchReport.duplicateWarnings.length > 0 && (
                <span className="fc-badge fc-badge--warning">
                  <AlertTriangle size={12} aria-hidden="true" />
                  {t("banner.dupWarning")}
                </span>
              )}
            </div>
            {batchOutcome?.ok && (
              <span className="fc-mono-meta">
                {formatBytes(batchOutcome.totalBytes)} ·{" "}
                {batchOutcome.durationMs} ms
              </span>
            )}
          </div>
        )}

        {/* Main dual-pane workspace */}
        {mode === "single" ? (
          <div className="fc-workspace">
            {/* Left Pane: File Dropzone + Expected Hash + Optional 2nd File */}
            <div className="fc-col">
              <section className="fc-panel">
                <div className="fc-panel-header">
                  <div className="fc-panel-title-group">
                    <span className="fc-panel-title">
                      {t("single.filePanelTitle")}
                    </span>
                    {primaryFile && primaryFile.size === 0 && (
                      <span className="fc-badge fc-badge--neutral">
                        {t("single.zeroByteBadge")}
                      </span>
                    )}
                  </div>
                  <div className="fc-panel-actions">
                    {primaryFile && (
                      <button
                        type="button"
                        className="fc-btn fc-btn--sm"
                        onClick={() => primaryInputRef.current?.click()}
                      >
                        <Upload size={12} aria-hidden="true" />
                        {t("action.changeFile")}
                      </button>
                    )}
                    <button
                      type="button"
                      className={`fc-btn fc-btn--sm${showSecondFile ? " fc-btn--primary" : ""}`}
                      onClick={() => {
                        setShowSecondFile((prev) => {
                          if (prev) {
                            handleSelectSecondFile(null);
                          }
                          return !prev;
                        });
                      }}
                    >
                      {t("action.compareSecondToggle")}
                    </button>
                  </div>
                </div>

                <div className="fc-panel-body">
                  <input
                    ref={primaryInputRef}
                    type="file"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0] ?? null;
                      e.target.value = "";
                      if (f) handleSelectPrimaryFile(f);
                    }}
                  />

                  {!primaryFile ? (
                    <div
                      className={`fc-dropzone${isDraggingPrimary ? " is-dragging" : ""}`}
                      role="button"
                      tabIndex={0}
                      onClick={() => primaryInputRef.current?.click()}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          primaryInputRef.current?.click();
                        }
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingPrimary(true);
                      }}
                      onDragLeave={() => setIsDraggingPrimary(false)}
                      onDrop={handlePrimaryDrop}
                    >
                      <FileUp size={20} aria-hidden="true" />
                      <div className="fc-dropzone-title">
                        {t("single.dropTitle")}
                      </div>
                      <div className="fc-dropzone-hint">
                        {t("single.dropHint")}
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`fc-file-card${isDraggingPrimary ? " is-dragging" : ""}`}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDraggingPrimary(true);
                      }}
                      onDragLeave={() => setIsDraggingPrimary(false)}
                      onDrop={handlePrimaryDrop}
                    >
                      <div className="fc-file-row">
                        <span className="fc-file-name">{primaryFile.name}</span>
                        <button
                          type="button"
                          className="fc-btn fc-btn--ghost fc-btn--icon"
                          aria-label={t("action.remove")}
                          onClick={() => handleSelectPrimaryFile(null)}
                        >
                          <Trash2 size={13} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="fc-file-meta">
                        <span>{formatBytes(primaryFile.size)}</span>
                        <span>·</span>
                        <span>
                          {primaryFile.type || t("single.mimeUnknown")}
                        </span>
                        <span>·</span>
                        <span>
                          {t("single.lastModified")}:{" "}
                          {formatTimestamp(primaryFile.lastModified)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </section>

              {/* Expected Checksum Input */}
              <section className="fc-panel">
                <div className="fc-panel-header">
                  <div className="fc-panel-title-group">
                    <span className="fc-panel-title">
                      {t("single.expectedTitle")}
                    </span>
                    {expectedParse.status === "valid" && (
                      <span className="fc-badge fc-badge--neutral fc-badge--mono">
                        {t("single.inferredAlgo", {
                          algo: expectedParse.inferredAlgorithms.join(" / "),
                        })}
                      </span>
                    )}
                    {expectedParse.status === "invalid" && (
                      <span className="fc-badge fc-badge--error">
                        {t("verify.invalidFormat")}
                      </span>
                    )}
                  </div>
                </div>
                <div className="fc-panel-body">
                  <textarea
                    className="fc-textarea"
                    value={expectedInput}
                    onChange={(e) => setExpectedInput(e.target.value)}
                    placeholder={t("single.expectedPlaceholder")}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                    rows={3}
                  />
                  {expectedParse.status === "valid" &&
                    expectedParse.extractedFileName && (
                      <div className="fc-mono-meta">
                        {t("single.extractedFile", {
                          name: expectedParse.extractedFileName,
                        })}
                      </div>
                    )}
                  {expectedParse.status === "invalid" && (
                    <div
                      className="fc-mono-meta"
                      style={{ color: "var(--color-error)" }}
                    >
                      {t(expectedReasonToKey(expectedParse.reason), {
                        actual: expectedParse.actualHexLength ?? 0,
                        expected: expectedParse.expectedHexLength ?? 0,
                        algo: expectedParse.explicitAlgorithm ?? "",
                      })}
                    </div>
                  )}
                </div>
              </section>

              {/* Optional Second File Compare */}
              {showSecondFile && (
                <section className="fc-panel">
                  <div className="fc-panel-header">
                    <span className="fc-panel-title">
                      {t("single.secondFileTitle")}
                    </span>
                    {secondFile && (
                      <button
                        type="button"
                        className="fc-btn fc-btn--sm"
                        onClick={() => secondInputRef.current?.click()}
                      >
                        {t("action.changeFile")}
                      </button>
                    )}
                  </div>
                  <div className="fc-panel-body">
                    <input
                      ref={secondInputRef}
                      type="file"
                      hidden
                      onChange={(e) => {
                        const f = e.target.files?.[0] ?? null;
                        e.target.value = "";
                        if (f) handleSelectSecondFile(f);
                      }}
                    />
                    {!secondFile ? (
                      <div
                        className={`fc-dropzone fc-dropzone--compact${isDraggingSecond ? " is-dragging" : ""}`}
                        role="button"
                        tabIndex={0}
                        onClick={() => secondInputRef.current?.click()}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === " ") {
                            e.preventDefault();
                            secondInputRef.current?.click();
                          }
                        }}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDraggingSecond(true);
                        }}
                        onDragLeave={() => setIsDraggingSecond(false)}
                        onDrop={handleSecondDrop}
                      >
                        <FileUp size={16} aria-hidden="true" />
                        <div className="fc-dropzone-title">
                          {t("single.secondDropTitle")}
                        </div>
                      </div>
                    ) : (
                      <div className="fc-file-card">
                        <div className="fc-file-row">
                          <span className="fc-file-name">
                            {secondFile.name}
                          </span>
                          <button
                            type="button"
                            className="fc-btn fc-btn--ghost fc-btn--icon"
                            aria-label={t("action.remove")}
                            onClick={() => handleSelectSecondFile(null)}
                          >
                            <Trash2 size={13} aria-hidden="true" />
                          </button>
                        </div>
                        <div className="fc-file-meta">
                          <span>{formatBytes(secondFile.size)}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
              )}
            </div>

            {/* Right Pane: Computed Digests Board */}
            <section className="fc-panel fc-panel--grow">
              <div className="fc-panel-header">
                <span className="fc-panel-title">
                  {t("single.resultsTitle")}
                </span>
                <div className="fc-panel-actions">
                  <button
                    type="button"
                    className="fc-btn fc-btn--sm"
                    disabled={!singleOutcome?.ok}
                    onClick={() => {
                      if (!singleOutcome?.ok) return;
                      const txt = formatSingleFileAllDigests(
                        singleOutcome.data.digests,
                        outputFormat,
                        singleOutcome.data.fileName,
                      );
                      void copyToClipboard(txt, "copy-all");
                    }}
                  >
                    {copiedId === "copy-all" ? (
                      <Check size={12} aria-hidden="true" />
                    ) : (
                      <Copy size={12} aria-hidden="true" />
                    )}
                    {t("action.copyAll")}
                  </button>
                  <button
                    type="button"
                    className="fc-btn fc-btn--sm"
                    disabled={!singleOutcome?.ok}
                    onClick={handleExportSingleChecksum}
                  >
                    <Download size={12} aria-hidden="true" />
                    {t("action.exportChecksum")}
                  </button>
                </div>
              </div>

              <div className="fc-panel-body">
                {hasWeakAlgorithmSelected && (
                  <div className="fc-weak-note">
                    <ShieldAlert
                      size={14}
                      aria-hidden="true"
                      style={{ flexShrink: 0, marginTop: 1 }}
                    />
                    <span>{t("tier.weakWarning")}</span>
                  </div>
                )}

                {!singleOutcome?.ok ? (
                  <div className="fc-empty-state">
                    {t("single.resultsEmpty")}
                  </div>
                ) : (
                  <div className="fc-digest-list">
                    {singleOutcome.data.digests.map((item) => {
                      const displayVal = formatChecksumDigest(
                        item,
                        outputFormat,
                      );
                      const isMatched =
                        singleVerify.status === "matched" &&
                        singleVerify.matchedAlgorithm === item.id;
                      const isMismatched =
                        singleVerify.status === "mismatched" &&
                        singleVerify.inferredAlgorithms.includes(item.id);
                      const tierLabel =
                        item.tier === "recommended"
                          ? t("tier.recommended")
                          : item.tier === "legacy"
                            ? t("tier.legacy")
                            : t("tier.checksum");

                      return (
                        <div
                          key={item.id}
                          className={`fc-digest-card${isMatched ? " is-matched" : ""}${isMismatched ? " is-mismatched" : ""}`}
                        >
                          <div className="fc-digest-top">
                            <div className="fc-digest-title">
                              <span>{item.label}</span>
                              <span className="fc-badge fc-badge--neutral fc-badge--mono">
                                {item.bits}b
                              </span>
                              <span
                                className={`fc-badge ${
                                  item.tier === "recommended"
                                    ? "fc-badge--success"
                                    : "fc-badge--warning"
                                }`}
                              >
                                {tierLabel}
                              </span>
                              {isMatched && (
                                <span className="fc-badge fc-badge--success">
                                  <CheckCircle2 size={11} aria-hidden="true" />
                                  {t("verify.matchBadge")}
                                </span>
                              )}
                              {isMismatched && (
                                <span className="fc-badge fc-badge--error">
                                  <XCircle size={11} aria-hidden="true" />
                                  {t("verify.mismatchBadge")}
                                </span>
                              )}
                            </div>

                            <button
                              type="button"
                              className="fc-btn fc-btn--xs"
                              onClick={() =>
                                void copyToClipboard(displayVal, item.id)
                              }
                            >
                              {copiedId === item.id ? (
                                <>
                                  <Check size={11} aria-hidden="true" />
                                  {t("action.copied")}
                                </>
                              ) : (
                                <>
                                  <Copy size={11} aria-hidden="true" />
                                  {t("action.copy")}
                                </>
                              )}
                            </button>
                          </div>

                          <div className="fc-digest-val">{displayVal}</div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : (
          /* Mode 2: Batch Manifest Verification */
          <div className="fc-workspace">
            {/* Left Pane: Batch File Queue + Manifest Input */}
            <div className="fc-col">
              <section className="fc-panel">
                <div className="fc-panel-header">
                  <div className="fc-panel-title-group">
                    <span className="fc-panel-title">
                      {t("batch.filesTitle")}
                    </span>
                    {batchFiles.length > 0 && (
                      <span className="fc-badge fc-badge--neutral fc-badge--mono">
                        {t("batch.filesCount", {
                          count: batchFiles.length,
                          size: formatBytes(batchTotalBytes),
                        })}
                      </span>
                    )}
                  </div>
                  <div className="fc-panel-actions">
                    <button
                      type="button"
                      className="fc-btn fc-btn--sm"
                      onClick={() => batchInputRef.current?.click()}
                    >
                      <Upload size={12} aria-hidden="true" />
                      {t("action.addFiles")}
                    </button>
                  </div>
                </div>

                <div className="fc-panel-body">
                  <input
                    ref={batchInputRef}
                    type="file"
                    multiple
                    hidden
                    onChange={(e) => {
                      if (e.target.files) appendBatchFiles(e.target.files);
                      e.target.value = "";
                    }}
                  />

                  <div
                    className={`fc-dropzone fc-dropzone--compact${isDraggingBatch ? " is-dragging" : ""}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => batchInputRef.current?.click()}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        batchInputRef.current?.click();
                      }
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingBatch(true);
                    }}
                    onDragLeave={() => setIsDraggingBatch(false)}
                    onDrop={handleBatchDrop}
                  >
                    <Files size={16} aria-hidden="true" />
                    <div className="fc-dropzone-title">
                      {t("batch.filesDropTitle")}
                    </div>
                    <div className="fc-dropzone-hint">
                      {t("batch.filesDropHint", {
                        maxFiles: FILE_CHECKSUM_LIMITS.maxBatchFiles,
                        maxTotal: formatBytes(
                          FILE_CHECKSUM_LIMITS.maxTotalBatchBytes,
                        ),
                      })}
                    </div>
                  </div>

                  {batchFiles.length > 0 && (
                    <div className="fc-queue-list">
                      {batchFiles.map((item) => (
                        <div key={item.id} className="fc-queue-item">
                          <span className="fc-queue-name" title={item.name}>
                            {item.name}
                          </span>
                          <span className="fc-mono-meta">
                            {formatBytes(item.file.size)}
                          </span>
                          <button
                            type="button"
                            className="fc-btn fc-btn--ghost fc-btn--icon"
                            aria-label={t("action.remove")}
                            onClick={() => handleRemoveBatchFile(item.id)}
                          >
                            <Trash2 size={12} aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {/* Checksum Manifest Input */}
              <section className="fc-panel fc-panel--grow">
                <div className="fc-panel-header">
                  <div className="fc-panel-title-group">
                    <span className="fc-panel-title">
                      {t("batch.manifestTitle")}
                    </span>
                    {manifestParse.ok && manifestParse.entries.length > 0 && (
                      <span className="fc-badge fc-badge--neutral fc-badge--mono">
                        {t("batch.manifestStats", {
                          entries: manifestParse.entries.length,
                        })}
                      </span>
                    )}
                    {manifestParse.ok && manifestParse.hadBom && (
                      <span className="fc-badge fc-badge--warning">
                        {t("batch.manifestBom")}
                      </span>
                    )}
                    {manifestParse.ok &&
                      manifestParse.diagnostics.length > 0 && (
                        <span className="fc-badge fc-badge--error">
                          {t("batch.manifestErrors", {
                            count: manifestParse.diagnostics.length,
                          })}
                        </span>
                      )}
                  </div>
                  <div className="fc-panel-actions">
                    <input
                      ref={manifestInputRef}
                      type="file"
                      accept=".txt,.sha256,.sha384,.sha512,.sha1,.md5,.sfv,.sum,.sums"
                      hidden
                      onChange={handleManifestFileImport}
                    />
                    <button
                      type="button"
                      className="fc-btn fc-btn--sm"
                      onClick={() => manifestInputRef.current?.click()}
                    >
                      <FileUp size={12} aria-hidden="true" />
                      {t("action.importManifest")}
                    </button>
                  </div>
                </div>

                <div className="fc-panel-body">
                  <textarea
                    className="fc-textarea fc-textarea--manifest"
                    value={manifestText}
                    onChange={(e) => setManifestText(e.target.value)}
                    placeholder={t("batch.manifestPlaceholder")}
                    autoComplete="off"
                    autoCorrect="off"
                    autoCapitalize="off"
                    spellCheck={false}
                  />
                  {manifestParse.ok && manifestParse.diagnostics.length > 0 && (
                    <div className="fc-diag-list" role="alert">
                      {manifestParse.diagnostics.slice(0, 20).map((d) => (
                        <div key={`${d.line}-${d.code}`}>
                          {t("batch.manifestLineErr", {
                            line: d.line,
                            reason: t(manifestLineErrorToKey(d.code)),
                          })}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>

            {/* Right Pane: Batch Verification Matrix */}
            <section className="fc-panel fc-panel--grow">
              <div className="fc-panel-header">
                <div className="fc-panel-title-group">
                  <span className="fc-panel-title">
                    {t("batch.resultsTitle")}
                  </span>
                </div>
                <div className="fc-panel-actions">
                  <button
                    type="button"
                    className="fc-btn fc-btn--sm"
                    disabled={
                      !batchOutcome?.ok || batchOutcome.items.length === 0
                    }
                    onClick={handleExportBatchGnu}
                  >
                    <Download size={12} aria-hidden="true" />
                    {t("action.exportGnu")}
                  </button>
                  <button
                    type="button"
                    className="fc-btn fc-btn--sm"
                    disabled={!batchReport || batchReport.rows.length === 0}
                    onClick={handleExportBatchJson}
                  >
                    {t("action.exportJson")}
                  </button>
                  <button
                    type="button"
                    className="fc-btn fc-btn--sm"
                    disabled={!batchReport || batchReport.rows.length === 0}
                    onClick={handleExportBatchCsv}
                  >
                    {t("action.exportCsv")}
                  </button>
                  <button
                    type="button"
                    className="fc-btn fc-btn--sm"
                    disabled={!batchReport || batchReport.rows.length === 0}
                    onClick={handleCopyBatchSummary}
                  >
                    {copiedId === "batch-summary" ? (
                      <Check size={12} aria-hidden="true" />
                    ) : (
                      <Copy size={12} aria-hidden="true" />
                    )}
                    {t("action.copySummary")}
                  </button>
                </div>
              </div>

              <div className="fc-panel-body">
                {batchReport && batchReport.rows.length > 0 && (
                  <div className="fc-filter-row">
                    {(
                      [
                        [
                          "ALL",
                          `${t("batch.filterAll")} (${batchReport.summary.total})`,
                        ],
                        [
                          "PASS",
                          `${t("batch.filterPass")} (${batchReport.summary.pass})`,
                        ],
                        [
                          "FAIL",
                          `${t("batch.filterFail")} (${batchReport.summary.fail})`,
                        ],
                        [
                          "MISSING_FILE",
                          `${t("batch.filterMissing")} (${batchReport.summary.missing})`,
                        ],
                        [
                          "UNLISTED_FILE",
                          `${t("batch.filterUnlisted")} (${batchReport.summary.unlisted})`,
                        ],
                        [
                          "ERROR",
                          `${t("batch.filterError")} (${batchReport.summary.error})`,
                        ],
                      ] as const
                    ).map(([statusKey, label]) => (
                      <button
                        key={statusKey}
                        type="button"
                        className={`fc-chip${batchFilter === statusKey ? " is-selected" : ""}`}
                        onClick={() => setBatchFilter(statusKey)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                )}

                {!batchReport || batchReport.rows.length === 0 ? (
                  <div className="fc-empty-state">
                    {t("batch.resultsEmpty")}
                  </div>
                ) : (
                  <div className="fc-matrix-wrap">
                    <table className="fc-matrix-table">
                      <thead>
                        <tr>
                          <th>{t("batch.colStatus")}</th>
                          <th>{t("batch.colFile")}</th>
                          <th>{t("batch.colAlgo")}</th>
                          <th>{t("batch.colActual")}</th>
                          <th>{t("batch.colExpected")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredBatchRows.map((row) => {
                          const badgeClass =
                            row.status === "PASS"
                              ? "fc-badge--success"
                              : row.status === "FAIL" || row.status === "ERROR"
                                ? "fc-badge--error"
                                : row.status === "MISSING_FILE"
                                  ? "fc-badge--warning"
                                  : "fc-badge--neutral";
                          return (
                            <tr key={row.rowId}>
                              <td>
                                <span className={`fc-badge ${badgeClass}`}>
                                  {t(`status.${row.status}`)}
                                </span>
                              </td>
                              <td>
                                <div className="fc-file-name">
                                  {row.fileName}
                                </div>
                                {row.fileSize !== null && (
                                  <div className="fc-mono-meta">
                                    {formatBytes(row.fileSize)}
                                  </div>
                                )}
                              </td>
                              <td className="fc-mono-meta">
                                {row.algorithm ?? "—"}
                              </td>
                              <td>
                                {row.actualHexLower ? (
                                  <div className="fc-matrix-digest">
                                    {row.actualHexLower}{" "}
                                    <button
                                      type="button"
                                      className="fc-btn fc-btn--ghost fc-btn--icon"
                                      aria-label={t("action.copy")}
                                      onClick={() =>
                                        void copyToClipboard(
                                          row.actualHexLower!,
                                          row.rowId,
                                        )
                                      }
                                    >
                                      {copiedId === row.rowId ? (
                                        <Check size={11} aria-hidden="true" />
                                      ) : (
                                        <Copy size={11} aria-hidden="true" />
                                      )}
                                    </button>
                                  </div>
                                ) : (
                                  <span className="fc-mono-meta">—</span>
                                )}
                              </td>
                              <td>
                                {row.expectedHexLower ? (
                                  <div
                                    className={`fc-matrix-digest${row.status === "FAIL" ? " fc-matrix-digest--expected" : ""}`}
                                  >
                                    {row.expectedHexLower}
                                  </div>
                                ) : (
                                  <span className="fc-mono-meta">—</span>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
