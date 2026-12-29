/**
 * @file T-43 Hash Result Comparison workbench page (`FEAT-T-43`).
 *
 * Security & privacy guarantees:
 * - 100% pure browser in-memory execution via `src/utils/hashCompare/`.
 * - ZERO uploads, ZERO third-party API calls, ZERO console logging,
 *   ZERO persistent browser storage writes, ZERO dynamic script evaluation or raw HTML injection.
 * - All digest equality checks run in constant time (`timingSafeEqualBytes`).
 * - Truncated prefixes never pass as matches.
 * - Content-First layout: no large heading, single-row compact toolbar (<= 44px),
 *   roving-tabindex radiogroups, fixed font-weight 400, tabular-nums,
 *   scrollbar-gutter: stable, light/dark mode, ToolHelpButton, Sticky Footer safe.
 */

import {
  Fragment,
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
  ArrowLeftRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eraser,
  FileUp,
  Play,
  Sparkles,
  XCircle,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { measureUtf8Bytes } from "../../utils/hashTool/encoding.ts";
import {
  getCodePointSelectionEnd,
  positionToUtf16Offset,
  utf16OffsetToPosition,
} from "../../utils/jsonTool/position.ts";
import {
  MAX_BATCH_INPUT_BYTES,
  MAX_SINGLE_HASH_CHARS,
  compareHashBatch,
  compareHashPair,
  formatBatchDiffCsv,
  formatBatchDiffJson,
  type BatchAlignMode,
  type BatchCompareRow,
  type BatchCompareSuccess,
  type BatchRowStatus,
  type CompareMode,
  type EncodingHint,
  type HashCompareError,
  type MismatchDiagnostics,
  type PairCompareResult,
} from "../../utils/hashCompare/index.ts";
import {
  HASH_COMPARE_EXAMPLES,
  useHashCompareTranslation,
  type HashCompareExample,
} from "./i18n";
import "./hash-compare.css";

type WorkbenchMode = "pair" | "batch";
type BatchFilter = "ALL" | BatchRowStatus;

const WORKBENCH_MODES: readonly WorkbenchMode[] = ["pair", "batch"];
const COMPARE_MODES: readonly CompareMode[] = ["canonical", "strict-text"];
const BATCH_ALIGN_MODES: readonly BatchAlignMode[] = ["manifest", "line-by-line"];
const ENCODING_OPTIONS: readonly EncodingHint[] = [
  "auto",
  "hex",
  "base64",
  "base64url",
];

function countLines(text: string): number {
  if (!text) return 0;
  return text.split(/\r\n|\n|\r/).length;
}

function triggerPureMemoryDownload(
  content: string,
  fileName: string,
  mimeType: string,
): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  try {
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  } finally {
    URL.revokeObjectURL(url);
  }
}

function renderDiffLine(
  diagnostics: MismatchDiagnostics,
  side: "left" | "right",
) {
  return diagnostics.segments.map((seg, idx) => {
    const text = side === "left" ? seg.leftText : seg.rightText;
    if (!text) return null;
    const cls =
      seg.kind === "equal"
        ? "hc-seg-equal"
        : seg.kind === "diff"
          ? "hc-seg-diff"
          : "hc-seg-extra";
    return (
      <span key={`${side}-${seg.startIndex}-${idx}`} className={cls}>
        {text}
      </span>
    );
  });
}

function handleRovingRadioKeyDown<T extends string>(
  e: ReactKeyboardEvent<HTMLButtonElement>,
  values: readonly T[],
  activeValue: T,
  onSelect: (next: T) => void,
) {
  const idx = values.indexOf(activeValue);
  if (idx < 0) return;
  let nextIdx = -1;
  if (e.key === "ArrowRight" || e.key === "ArrowDown") {
    nextIdx = (idx + 1) % values.length;
  } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
    nextIdx = (idx - 1 + values.length) % values.length;
  } else if (e.key === "Home") {
    nextIdx = 0;
  } else if (e.key === "End") {
    nextIdx = values.length - 1;
  }
  if (nextIdx >= 0) {
    e.preventDefault();
    onSelect(values[nextIdx]);
  }
}

export default function HashComparePage() {
  const copy = useCatalogTranslation();
  const { resolvedTheme } = useTheme();
  const { t, formatError, formatHammingInterpretation, formatRowErrorCode } =
    useHashCompareTranslation();

  // Workbench modes & options
  const [workbenchMode, setWorkbenchMode] = useState<WorkbenchMode>("pair");
  const [compareMode, setCompareMode] = useState<CompareMode>("canonical");
  const [batchAlignMode, setBatchAlignMode] =
    useState<BatchAlignMode>("manifest");
  const [leftEncodingHint, setLeftEncodingHint] =
    useState<EncodingHint>("auto");
  const [rightEncodingHint, setRightEncodingHint] =
    useState<EncodingHint>("auto");
  const [ignoreEmptyLines, setIgnoreEmptyLines] = useState(true);
  const [softWrap, setSoftWrap] = useState(false);

  // Pair inputs
  const [pairLeft, setPairLeft] = useState("");
  const [pairRight, setPairRight] = useState("");

  // Batch inputs
  const [batchLeft, setBatchLeft] = useState("");
  const [batchRight, setBatchRight] = useState("");

  // Live cursor positions in batch mode
  const [leftCursor, setLeftCursor] = useState({ line: 1, column: 1 });
  const [rightCursor, setRightCursor] = useState({ line: 1, column: 1 });

  // Results & errors
  const [pairResult, setPairResult] = useState<PairCompareResult | null>(null);
  const [batchResult, setBatchResult] = useState<BatchCompareSuccess | null>(
    null,
  );
  const [batchError, setBatchError] = useState<HashCompareError | null>(null);
  const [batchFilter, setBatchFilter] = useState<BatchFilter>("ALL");
  const [expandedRowIds, setExpandedRowIds] = useState<Set<string>>(
    () => new Set(),
  );

  // UI transient states
  const [examplesOpen, setExamplesOpen] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [dragTarget, setDragTarget] = useState<"left" | "right" | null>(null);

  // Refs for focus/jump, file inputs, dropdown, and race protection
  const pairLeftRef = useRef<HTMLTextAreaElement | null>(null);
  const pairRightRef = useRef<HTMLTextAreaElement | null>(null);
  const batchLeftRef = useRef<HTMLTextAreaElement | null>(null);
  const batchRightRef = useRef<HTMLTextAreaElement | null>(null);
  const leftFileRef = useRef<HTMLInputElement | null>(null);
  const rightFileRef = useRef<HTMLInputElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const taskIdRef = useRef(0);

  // Deferred batch metrics to avoid keystroke jank on large manifests
  const deferredBatchLeft = useDeferredValue(batchLeft);
  const deferredBatchRight = useDeferredValue(batchRight);
  const leftBatchStats = useMemo(
    () => ({
      lines: countLines(deferredBatchLeft),
      bytes: measureUtf8Bytes(deferredBatchLeft),
    }),
    [deferredBatchLeft],
  );
  const rightBatchStats = useMemo(
    () => ({
      lines: countLines(deferredBatchRight),
      bytes: measureUtf8Bytes(deferredBatchRight),
    }),
    [deferredBatchRight],
  );

  // Close examples dropdown on outside click or Escape
  useEffect(() => {
    if (!examplesOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setExamplesOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExamplesOpen(false);
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [examplesOpen]);

  // Invalidate stale results whenever inputs or strategy change
  const invalidateResults = useCallback(() => {
    taskIdRef.current += 1;
    setPairResult(null);
    setBatchResult(null);
    setBatchError(null);
    setExpandedRowIds(new Set());
  }, []);

  const runComparison = useCallback(() => {
    const currentTaskId = taskIdRef.current + 1;
    taskIdRef.current = currentTaskId;

    if (workbenchMode === "pair") {
      const result = compareHashPair(pairLeft, pairRight, {
        mode: compareMode,
        leftEncodingHint,
        rightEncodingHint,
        stripSingleLineManifest: true,
      });
      if (taskIdRef.current !== currentTaskId) return;
      setPairResult(result);
      return;
    }

    // Batch mode: run asynchronously in a microtask with stale-task guard
    Promise.resolve().then(() => {
      if (taskIdRef.current !== currentTaskId) return;
      const outcome = compareHashBatch(batchLeft, batchRight, {
        alignMode: batchAlignMode,
        compareMode,
        ignoreEmptyLines,
        leftEncodingHint,
        rightEncodingHint,
      });
      if (taskIdRef.current !== currentTaskId) return;
      if (outcome.ok) {
        setBatchResult(outcome);
        setBatchError(null);
        setBatchFilter("ALL");
        setExpandedRowIds(new Set());
      } else {
        setBatchResult(null);
        setBatchError(outcome.error);
      }
    });
  }, [
    workbenchMode,
    pairLeft,
    pairRight,
    compareMode,
    leftEncodingHint,
    rightEncodingHint,
    batchLeft,
    batchRight,
    batchAlignMode,
    ignoreEmptyLines,
  ]);

  // IME-safe Ctrl/Cmd + Enter shortcut
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        runComparison();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [runComparison]);

  const handleSwap = useCallback(() => {
    invalidateResults();
    if (workbenchMode === "pair") {
      setPairLeft(pairRight);
      setPairRight(pairLeft);
      setLeftEncodingHint(rightEncodingHint);
      setRightEncodingHint(leftEncodingHint);
    } else {
      setBatchLeft(batchRight);
      setBatchRight(batchLeft);
    }
  }, [
    invalidateResults,
    workbenchMode,
    pairLeft,
    pairRight,
    leftEncodingHint,
    rightEncodingHint,
    batchLeft,
    batchRight,
  ]);

  const isCleanState = useMemo(() => {
    return (
      pairLeft === "" &&
      pairRight === "" &&
      batchLeft === "" &&
      batchRight === "" &&
      pairResult === null &&
      batchResult === null &&
      batchError === null &&
      workbenchMode === "pair" &&
      compareMode === "canonical" &&
      batchAlignMode === "manifest" &&
      leftEncodingHint === "auto" &&
      rightEncodingHint === "auto" &&
      ignoreEmptyLines === true &&
      softWrap === false
    );
  }, [
    pairLeft,
    pairRight,
    batchLeft,
    batchRight,
    pairResult,
    batchResult,
    batchError,
    workbenchMode,
    compareMode,
    batchAlignMode,
    leftEncodingHint,
    rightEncodingHint,
    ignoreEmptyLines,
    softWrap,
  ]);

  const handleClear = useCallback(() => {
    taskIdRef.current += 1;
    setWorkbenchMode("pair");
    setCompareMode("canonical");
    setBatchAlignMode("manifest");
    setLeftEncodingHint("auto");
    setRightEncodingHint("auto");
    setIgnoreEmptyLines(true);
    setSoftWrap(false);
    setPairLeft("");
    setPairRight("");
    setBatchLeft("");
    setBatchRight("");
    setPairResult(null);
    setBatchResult(null);
    setBatchError(null);
    setBatchFilter("ALL");
    setExpandedRowIds(new Set());
    setLeftCursor({ line: 1, column: 1 });
    setRightCursor({ line: 1, column: 1 });
    setExamplesOpen(false);
    toast.success(t("toast.cleared"));
  }, [t]);

  const handleLoadExample = useCallback(
    (example: HashCompareExample) => {
      taskIdRef.current += 1;
      setExamplesOpen(false);
      setPairResult(null);
      setBatchResult(null);
      setBatchError(null);
      setExpandedRowIds(new Set());
      setCompareMode("canonical");
      setLeftEncodingHint("auto");
      setRightEncodingHint("auto");

      if (example.mode === "pair") {
        setWorkbenchMode("pair");
        setPairLeft(example.left);
        setPairRight(example.right);
      } else {
        setWorkbenchMode("batch");
        if (example.batchAlignMode) setBatchAlignMode(example.batchAlignMode);
        setBatchLeft(example.left);
        setBatchRight(example.right);
      }
      toast.success(t("toast.exampleLoaded"));
    },
    [t],
  );

  const handleCopyText = useCallback(
    async (text: string, key: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedKey(key);
        toast.success(t("toast.copied"));
        window.setTimeout(() => {
          setCopiedKey((prev) => (prev === key ? null : prev));
        }, 1500);
      } catch {
        toast.error(t("toast.copyFailed"));
      }
    },
    [t],
  );

  const readLocalFileIntoSide = useCallback(
    (file: File, side: "left" | "right") => {
      const limitBytes =
        workbenchMode === "pair"
          ? MAX_SINGLE_HASH_CHARS * 4
          : MAX_BATCH_INPUT_BYTES;
      if (file.size > limitBytes) {
        toast.error(t("toast.importTooLarge"));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const text = typeof reader.result === "string" ? reader.result : "";
        invalidateResults();
        if (workbenchMode === "pair") {
          if (side === "left") setPairLeft(text);
          else setPairRight(text);
        } else {
          if (side === "left") setBatchLeft(text);
          else setBatchRight(text);
        }
        toast.success(t("toast.imported"));
      };
      reader.onerror = () => {
        toast.error(t("toast.importFailed"));
      };
      reader.readAsText(file, "utf-8");
    },
    [workbenchMode, invalidateResults, t],
  );

  const handleFileInputChange = useCallback(
    (side: "left" | "right") => (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (file) readLocalFileIntoSide(file, side);
    },
    [readLocalFileIntoSide],
  );

  const handleDrop = useCallback(
    (side: "left" | "right") => (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setDragTarget(null);
      const file = e.dataTransfer.files?.[0];
      if (file) readLocalFileIntoSide(file, side);
    },
    [readLocalFileIntoSide],
  );

  const handleJumpToError = useCallback(
    (err: HashCompareError) => {
      if (!err.position) return;
      const side = err.side ?? "left";
      const el =
        workbenchMode === "pair"
          ? side === "left"
            ? pairLeftRef.current
            : pairRightRef.current
          : side === "left"
            ? batchLeftRef.current
            : batchRightRef.current;
      const text =
        workbenchMode === "pair"
          ? side === "left"
            ? pairLeft
            : pairRight
          : side === "left"
            ? batchLeft
            : batchRight;
      if (!el) return;
      const start = positionToUtf16Offset(text, err.position);
      const end = getCodePointSelectionEnd(text, start);
      el.focus();
      el.setSelectionRange(start, end);
    },
    [workbenchMode, pairLeft, pairRight, batchLeft, batchRight],
  );

  const filteredBatchRows = useMemo<BatchCompareRow[]>(() => {
    if (!batchResult) return [];
    if (batchFilter === "ALL") return batchResult.rows;
    return batchResult.rows.filter((r) => r.status === batchFilter);
  }, [batchResult, batchFilter]);

  const toggleRowExpanded = useCallback((rowId: string) => {
    setExpandedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(rowId)) next.delete(rowId);
      else next.add(rowId);
      return next;
    });
  }, []);

  const handleExportBatch = useCallback(
    (format: "json" | "csv") => {
      if (!batchResult) return;
      if (format === "json") {
        triggerPureMemoryDownload(
          formatBatchDiffJson(batchResult),
          "hash-compare-report.json",
          "application/json;charset=utf-8",
        );
      } else {
        triggerPureMemoryDownload(
          formatBatchDiffCsv(batchResult),
          "hash-compare-report.csv",
          "text/csv;charset=utf-8",
        );
      }
      toast.success(t("toast.exported"));
    },
    [batchResult, t],
  );

  const handleCopyBatchSummary = useCallback(() => {
    if (!batchResult) return;
    const s = batchResult.summary;
    const lines = [
      `Total: ${s.total}`,
      `Match: ${s.match} (Equivalent: ${s.matchEquivalent})`,
      `Changed: ${s.changed}`,
      `Only A: ${s.onlyLeft}`,
      `Only B: ${s.onlyRight}`,
      `Invalid: ${s.invalid}`,
    ];
    void handleCopyText(lines.join("\n"), "batch-summary");
  }, [batchResult, handleCopyText]);

  const activeNormalized = pairResult?.left?.normalized ?? null;
  const normalizedRows = useMemo(() => {
    if (!activeNormalized) return [];
    const list: Array<{ id: string; label: string; value: string }> = [
      { id: "hexLower", label: t("norm.hexLower"), value: activeNormalized.hexLower },
      { id: "hexUpper", label: t("norm.hexUpper"), value: activeNormalized.hexUpper },
      { id: "colon", label: t("norm.colon"), value: activeNormalized.colonFingerprint },
      { id: "base64", label: t("norm.base64"), value: activeNormalized.base64 },
      { id: "base64url", label: t("norm.base64url"), value: activeNormalized.base64url },
    ];
    if (activeNormalized.sri) {
      list.push({ id: "sri", label: t("norm.sri"), value: activeNormalized.sri });
    }
    return list;
  }, [activeNormalized, t]);

  return (
    <ToolPageLayout
      title={copy.tool("hash-compare", "name")}
      description={copy.tool("hash-compare", "description")}
      className="hc-page"
    >
      <Toaster
        theme={resolvedTheme === "dark" ? "dark" : "light"}
        position="bottom-right"
        richColors={false}
      />

      <div className="hc-shell">
        {/* Top Single-Row Compact Toolbar (<= 44px) */}
        <div className="hc-toolbar">
          <div className="hc-toolbar-group">
            <div
              className="hc-segmented"
              role="radiogroup"
              aria-label={t("mode.groupLabel")}
            >
              {WORKBENCH_MODES.map((m) => {
                const active = workbenchMode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`hc-segmented-btn${active ? " is-active" : ""}`}
                    onClick={() => {
                      if (m !== workbenchMode) {
                        invalidateResults();
                        setWorkbenchMode(m);
                      }
                    }}
                    onKeyDown={(e) =>
                      handleRovingRadioKeyDown(
                        e,
                        WORKBENCH_MODES,
                        workbenchMode,
                        (next) => {
                          invalidateResults();
                          setWorkbenchMode(next);
                        },
                      )
                    }
                  >
                    {m === "pair" ? t("mode.pair") : t("mode.batch")}
                  </button>
                );
              })}
            </div>

            <span className="hc-toolbar-divider" aria-hidden="true" />

            <div
              className="hc-segmented"
              role="radiogroup"
              aria-label={t("strategy.groupLabel")}
            >
              {COMPARE_MODES.map((cm) => {
                const active = compareMode === cm;
                return (
                  <button
                    key={cm}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    tabIndex={active ? 0 : -1}
                    className={`hc-segmented-btn${active ? " is-active" : ""}`}
                    onClick={() => {
                      if (cm !== compareMode) {
                        invalidateResults();
                        setCompareMode(cm);
                      }
                    }}
                    onKeyDown={(e) =>
                      handleRovingRadioKeyDown(
                        e,
                        COMPARE_MODES,
                        compareMode,
                        (next) => {
                          invalidateResults();
                          setCompareMode(next);
                        },
                      )
                    }
                  >
                    {cm === "canonical"
                      ? t("strategy.canonical")
                      : t("strategy.strictText")}
                  </button>
                );
              })}
            </div>

            {workbenchMode === "batch" && (
              <>
                <span className="hc-toolbar-divider" aria-hidden="true" />
                <div
                  className="hc-segmented"
                  role="radiogroup"
                  aria-label={t("align.groupLabel")}
                >
                  {BATCH_ALIGN_MODES.map((am) => {
                    const active = batchAlignMode === am;
                    return (
                      <button
                        key={am}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        tabIndex={active ? 0 : -1}
                        className={`hc-segmented-btn${active ? " is-active" : ""}`}
                        onClick={() => {
                          if (am !== batchAlignMode) {
                            invalidateResults();
                            setBatchAlignMode(am);
                          }
                        }}
                        onKeyDown={(e) =>
                          handleRovingRadioKeyDown(
                            e,
                            BATCH_ALIGN_MODES,
                            batchAlignMode,
                            (next) => {
                              invalidateResults();
                              setBatchAlignMode(next);
                            },
                          )
                        }
                      >
                        {am === "manifest"
                          ? t("align.manifest")
                          : t("align.lineByLine")}
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          <div className="hc-toolbar-group">
            <button
              type="button"
              className="hc-btn hc-btn--primary"
              onClick={runComparison}
              title="Ctrl / Cmd + Enter"
            >
              <Play size={14} aria-hidden="true" />
              {t("action.compare")}
            </button>

            <button
              type="button"
              className="hc-btn"
              onClick={handleSwap}
            >
              <ArrowLeftRight size={14} aria-hidden="true" />
              {t("action.swap")}
            </button>

            <div className="hc-dropdown-wrap" ref={dropdownRef}>
              <button
                type="button"
                className="hc-btn"
                aria-expanded={examplesOpen}
                aria-haspopup="menu"
                onClick={() => setExamplesOpen((prev) => !prev)}
              >
                <Sparkles size={14} aria-hidden="true" />
                {t("action.examples")}
                <ChevronDown size={13} aria-hidden="true" />
              </button>
              {examplesOpen && (
                <div className="hc-dropdown-menu" role="menu">
                  {HASH_COMPARE_EXAMPLES.map((ex) => (
                    <button
                      key={ex.id}
                      type="button"
                      role="menuitem"
                      className="hc-dropdown-item"
                      onClick={() => handleLoadExample(ex)}
                    >
                      <span className="hc-dropdown-item-title">
                        {t(ex.titleKey)}
                      </span>
                      <span className="hc-dropdown-item-desc">
                        {t(ex.descKey)}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              className="hc-btn hc-btn--ghost"
              disabled={isCleanState}
              onClick={handleClear}
            >
              <Eraser size={14} aria-hidden="true" />
              {t("action.clear")}
            </button>

            <ToolHelpButton toolId="hash-compare" />
          </div>
        </div>

        {/* Hidden local file inputs (pure memory FileReader) */}
        <input
          ref={leftFileRef}
          type="file"
          className="hc-hidden-file"
          accept=".txt,.sha256,.sha512,.sha1,.md5,.sfv,.sum,.sums"
          onChange={handleFileInputChange("left")}
        />
        <input
          ref={rightFileRef}
          type="file"
          className="hc-hidden-file"
          accept=".txt,.sha256,.sha512,.sha1,.md5,.sfv,.sum,.sums"
          onChange={handleFileInputChange("right")}
        />

        {/* Status / Verdict / Error Banner (zero idle placeholder) */}
        {workbenchMode === "pair" && pairResult && (
          <>
            {pairResult.status === "INVALID" ? (
              <div className="hc-banner hc-banner--error" role="alert">
                <div className="hc-banner-main">
                  <AlertCircle size={16} aria-hidden="true" />
                  <span>
                    {pairResult.errors.map((e) => formatError(e)).join(" ")}
                  </span>
                </div>
                <div className="hc-banner-meta">
                  {pairResult.errors.map(
                    (err, idx) =>
                      err.position && (
                        <button
                          key={`${err.code}-${idx}`}
                          type="button"
                          className="hc-btn hc-btn--xs"
                          onClick={() => handleJumpToError(err)}
                        >
                          {t("action.jumpToError")} (Ln {err.position.line}, Col{" "}
                          {err.position.column})
                        </button>
                      ),
                  )}
                </div>
              </div>
            ) : pairResult.equal ? (
              <div className="hc-banner hc-banner--success" role="status">
                <div className="hc-banner-main">
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>
                    {pairResult.status === "MATCH_EXACT"
                      ? t("status.matchExact")
                      : t("status.matchEquivalent")}
                  </span>
                  {pairResult.warnings.includes("WEAK_CRYPTO_ALGORITHM") && (
                    <span className="hc-badge hc-badge--warning">
                      <AlertTriangle size={12} aria-hidden="true" />
                      {t("status.weakAlgo")}
                    </span>
                  )}
                  {pairResult.warnings.includes("NON_CRYPTO_CHECKSUM") && (
                    <span className="hc-badge hc-badge--warning">
                      <AlertTriangle size={12} aria-hidden="true" />
                      {t("status.nonCrypto")}
                    </span>
                  )}
                </div>
                <div className="hc-banner-meta">
                  {pairResult.left && (
                    <>
                      <span className="hc-badge">
                        {pairResult.left.algorithmInfo.primaryLabel}
                      </span>
                      <span className="hc-badge">
                        {pairResult.left.algorithmInfo.byteLength} B /{" "}
                        {pairResult.left.algorithmInfo.bitLength}-bit
                      </span>
                    </>
                  )}
                  <span className="hc-badge">
                    {pairResult.durationMs.toFixed(2)} ms
                  </span>
                </div>
              </div>
            ) : (
              <div className="hc-banner hc-banner--error" role="status">
                <div className="hc-banner-main">
                  <XCircle size={16} aria-hidden="true" />
                  <span>{t("status.mismatch")}</span>
                  {pairResult.diagnostics && (
                    <span className="hc-badge hc-badge--error">
                      {t("diag.firstDiffPos")} #
                      {pairResult.diagnostics.firstDiffCharPosition}
                    </span>
                  )}
                  {pairResult.diagnostics?.hamming && (
                    <span className="hc-badge hc-badge--error">
                      {t("diag.hamming")}{" "}
                      {pairResult.diagnostics.hamming.hammingBits} /{" "}
                      {pairResult.diagnostics.hamming.totalBits} bits (
                      {pairResult.diagnostics.hamming.percentage}%)
                    </span>
                  )}
                </div>
                <div className="hc-banner-meta">
                  {pairResult.left && pairResult.right && (
                    <span className="hc-badge">
                      A: {pairResult.left.bytes.length} B · B:{" "}
                      {pairResult.right.bytes.length} B
                    </span>
                  )}
                  <span className="hc-badge">
                    {pairResult.durationMs.toFixed(2)} ms
                  </span>
                </div>
              </div>
            )}

            {pairResult.warnings.includes("AMBIGUOUS_64_HEX_VS_SHA384_BASE64") && (
              <div className="hc-banner hc-banner--warning" role="status">
                <div className="hc-banner-main">
                  <AlertTriangle size={15} aria-hidden="true" />
                  <span>{t("status.ambiguous64")}</span>
                </div>
              </div>
            )}
          </>
        )}

        {workbenchMode === "batch" && batchError && (
          <div className="hc-banner hc-banner--error" role="alert">
            <div className="hc-banner-main">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{formatError(batchError)}</span>
            </div>
            {batchError.position && (
              <div className="hc-banner-meta">
                <button
                  type="button"
                  className="hc-btn hc-btn--xs"
                  onClick={() => handleJumpToError(batchError)}
                >
                  {t("action.jumpToError")} (Ln {batchError.position.line}, Col{" "}
                  {batchError.position.column})
                </button>
              </div>
            )}
          </div>
        )}

        {workbenchMode === "batch" && batchResult && (
          <div className="hc-banner hc-banner--neutral" role="status">
            <div className="hc-banner-main">
              <span className="hc-badge hc-badge--success">
                {t("batch.filter.MATCH")} {batchResult.summary.match}
              </span>
              <span className="hc-badge hc-badge--error">
                {t("batch.filter.CHANGED")} {batchResult.summary.changed}
              </span>
              <span className="hc-badge hc-badge--warning">
                {t("batch.filter.ONLY_LEFT")} {batchResult.summary.onlyLeft}
              </span>
              <span className="hc-badge hc-badge--info">
                {t("batch.filter.ONLY_RIGHT")} {batchResult.summary.onlyRight}
              </span>
              <span className="hc-badge">
                {t("batch.filter.INVALID")} {batchResult.summary.invalid}
              </span>
              {(batchResult.duplicateLeftKeys.length > 0 ||
                batchResult.duplicateRightKeys.length > 0) && (
                <span className="hc-badge hc-badge--warning">
                  <AlertTriangle size={12} aria-hidden="true" />
                  {t("batch.dupKeysWarning", {
                    names: [
                      ...batchResult.duplicateLeftKeys,
                      ...batchResult.duplicateRightKeys,
                    ].join(", "),
                  })}
                </span>
              )}
              {(batchResult.duplicateLeftHashes.length > 0 ||
                batchResult.duplicateRightHashes.length > 0) && (
                <span className="hc-badge hc-badge--warning">
                  <AlertTriangle size={12} aria-hidden="true" />
                  {t("batch.dupHashWarning", {
                    left: batchResult.duplicateLeftHashes.length,
                    right: batchResult.duplicateRightHashes.length,
                  })}
                </span>
              )}
            </div>
            <div className="hc-banner-meta">
              <span className="hc-badge">
                {batchResult.durationMs.toFixed(2)} ms
              </span>
            </div>
          </div>
        )}

        {/* PAIR MODE WORKSPACE */}
        {workbenchMode === "pair" && (
          <>
            <div className="hc-dual-grid">
              {/* Hash A Panel */}
              <div
                className={`hc-panel${dragTarget === "left" ? " is-dragover" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTarget("left");
                }}
                onDragLeave={() => setDragTarget(null)}
                onDrop={handleDrop("left")}
              >
                <div className="hc-panel-header">
                  <div className="hc-panel-title-row">
                    <span className="hc-panel-title">{t("panel.leftPair")}</span>
                    {pairResult?.left && (
                      <span className="hc-badge">
                        {pairResult.left.algorithmInfo.primaryLabel} ·{" "}
                        {pairResult.left.bytes.length} B (
                        {pairResult.left.detectedEncoding})
                      </span>
                    )}
                  </div>
                  <div className="hc-panel-actions">
                    <select
                      aria-label={`${t("panel.leftPair")} ${t("encoding.label")}`}
                      className="hc-select"
                      value={leftEncodingHint}
                      onChange={(e) => {
                        invalidateResults();
                        setLeftEncodingHint(e.target.value as EncodingHint);
                      }}
                    >
                      {ENCODING_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {t(`encoding.${opt}`)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="hc-btn hc-btn--sm"
                      onClick={() => leftFileRef.current?.click()}
                    >
                      <FileUp size={13} aria-hidden="true" />
                      {t("action.import")}
                    </button>
                  </div>
                </div>
                <textarea
                  ref={pairLeftRef}
                  className="hc-textarea"
                  aria-label={t("panel.leftPair")}
                  placeholder={t("panel.placeholderPair")}
                  value={pairLeft}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => {
                    invalidateResults();
                    setPairLeft(e.target.value);
                  }}
                />
              </div>

              {/* Hash B Panel */}
              <div
                className={`hc-panel${dragTarget === "right" ? " is-dragover" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTarget("right");
                }}
                onDragLeave={() => setDragTarget(null)}
                onDrop={handleDrop("right")}
              >
                <div className="hc-panel-header">
                  <div className="hc-panel-title-row">
                    <span className="hc-panel-title">{t("panel.rightPair")}</span>
                    {pairResult?.right && (
                      <span className="hc-badge">
                        {pairResult.right.algorithmInfo.primaryLabel} ·{" "}
                        {pairResult.right.bytes.length} B (
                        {pairResult.right.detectedEncoding})
                      </span>
                    )}
                  </div>
                  <div className="hc-panel-actions">
                    <select
                      aria-label={`${t("panel.rightPair")} ${t("encoding.label")}`}
                      className="hc-select"
                      value={rightEncodingHint}
                      onChange={(e) => {
                        invalidateResults();
                        setRightEncodingHint(e.target.value as EncodingHint);
                      }}
                    >
                      {ENCODING_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {t(`encoding.${opt}`)}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      className="hc-btn hc-btn--sm"
                      onClick={() => rightFileRef.current?.click()}
                    >
                      <FileUp size={13} aria-hidden="true" />
                      {t("action.import")}
                    </button>
                  </div>
                </div>
                <textarea
                  ref={pairRightRef}
                  className="hc-textarea"
                  aria-label={t("panel.rightPair")}
                  placeholder={t("panel.placeholderPair")}
                  value={pairRight}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => {
                    invalidateResults();
                    setPairRight(e.target.value);
                  }}
                />
              </div>
            </div>

            {/* Mismatch Diagnostics Board */}
            {pairResult && pairResult.status === "MISMATCH" && pairResult.diagnostics && (
              <div className="hc-board">
                <div className="hc-board-header">
                  <span className="hc-board-title">{t("diag.title")}</span>
                  {pairResult.diagnostics.algorithmConflict && (
                    <span className="hc-badge hc-badge--error">
                      {t("status.algoConflict", {
                        left: pairResult.diagnostics.algorithmConflict.left,
                        right: pairResult.diagnostics.algorithmConflict.right,
                      })}
                    </span>
                  )}
                  {pairResult.diagnostics.isPrefixTruncation && (
                    <span className="hc-badge hc-badge--warning">
                      <AlertTriangle size={12} aria-hidden="true" />
                      {t("status.prefixTruncation", {
                        len: pairResult.diagnostics.prefixTruncationLength ?? 0,
                      })}
                    </span>
                  )}
                </div>

                <div className="hc-metrics-strip">
                  <div className="hc-metric-pill">
                    <span className="hc-metric-label">
                      {t("diag.firstDiffPos")}
                    </span>
                    <span className="hc-metric-value">
                      #{pairResult.diagnostics.firstDiffCharPosition}
                      {pairResult.diagnostics.firstDiffByteIndex !== null
                        ? ` (byte ${pairResult.diagnostics.firstDiffByteIndex})`
                        : ""}
                    </span>
                  </div>
                  <div className="hc-metric-pill">
                    <span className="hc-metric-label">{t("diag.diffChars")}</span>
                    <span className="hc-metric-value">
                      {pairResult.diagnostics.diffCharCount} /{" "}
                      {pairResult.diagnostics.totalCompareChars}
                    </span>
                  </div>
                  {pairResult.diagnostics.diffByteCount !== null && (
                    <div className="hc-metric-pill">
                      <span className="hc-metric-label">
                        {t("diag.diffBytes")}
                      </span>
                      <span className="hc-metric-value">
                        {pairResult.diagnostics.diffByteCount} /{" "}
                        {pairResult.diagnostics.totalCompareBytes} B
                      </span>
                    </div>
                  )}
                  {pairResult.diagnostics.hamming && (
                    <div className="hc-metric-pill">
                      <span className="hc-metric-label">
                        {t("diag.hamming")}
                      </span>
                      <span className="hc-metric-value">
                        {pairResult.diagnostics.hamming.hammingBits} /{" "}
                        {pairResult.diagnostics.hamming.totalBits} bits (
                        {pairResult.diagnostics.hamming.percentage}%)
                      </span>
                    </div>
                  )}
                  {pairResult.diagnostics.lengthDiffChars !== 0 && (
                    <div className="hc-metric-pill">
                      <span className="hc-metric-label">
                        {t("diag.lengthDiff")}
                      </span>
                      <span className="hc-metric-value">
                        {pairResult.diagnostics.lengthDiffChars > 0 ? "+" : ""}
                        {pairResult.diagnostics.lengthDiffChars} chars
                      </span>
                    </div>
                  )}
                </div>

                {pairResult.diagnostics.hamming && (
                  <div className="hc-banner hc-banner--neutral">
                    <span>
                      {formatHammingInterpretation(
                        pairResult.diagnostics.hamming.interpretation,
                      )}
                    </span>
                  </div>
                )}

                <div className="hc-diff-box">
                  <div className="hc-diff-line">
                    <span className="hc-diff-row-label">
                      {t("diag.leftRow")}
                    </span>
                    <code className="hc-diff-code">
                      {renderDiffLine(pairResult.diagnostics, "left")}
                    </code>
                  </div>
                  <div className="hc-diff-line">
                    <span className="hc-diff-row-label">
                      {t("diag.rightRow")}
                    </span>
                    <code className="hc-diff-code">
                      {renderDiffLine(pairResult.diagnostics, "right")}
                    </code>
                  </div>
                </div>
              </div>
            )}

            {/* Normalized Multi-Encoding Reference Board */}
            {pairResult && pairResult.status !== "INVALID" && normalizedRows.length > 0 && (
              <div className="hc-board">
                <div className="hc-board-header">
                  <span className="hc-board-title">{t("norm.title")}</span>
                </div>
                <div className="hc-norm-grid">
                  {normalizedRows.map((row) => (
                    <div key={row.id} className="hc-norm-row">
                      <span className="hc-norm-label">{row.label}</span>
                      <code className="hc-norm-val" title={row.value}>
                        {row.value}
                      </code>
                      <button
                        type="button"
                        className="hc-btn hc-btn--xs"
                        onClick={() => void handleCopyText(row.value, row.id)}
                      >
                        {copiedKey === row.id ? (
                          <Check size={12} aria-hidden="true" />
                        ) : (
                          <Copy size={12} aria-hidden="true" />
                        )}
                        {copiedKey === row.id
                          ? t("action.copied")
                          : t("action.copy")}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        {/* BATCH MODE WORKSPACE */}
        {workbenchMode === "batch" && (
          <>
            <div className="hc-dual-grid">
              {/* Batch A */}
              <div
                className={`hc-panel${dragTarget === "left" ? " is-dragover" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTarget("left");
                }}
                onDragLeave={() => setDragTarget(null)}
                onDrop={handleDrop("left")}
              >
                <div className="hc-panel-header">
                  <div className="hc-panel-title-row">
                    <span className="hc-panel-title">{t("panel.leftBatch")}</span>
                    <span className="hc-badge">
                      Ln {leftCursor.line}, Col {leftCursor.column}
                    </span>
                  </div>
                  <div className="hc-panel-actions">
                    {batchAlignMode === "line-by-line" && (
                      <label className="hc-checkbox-label">
                        <input
                          type="checkbox"
                          checked={ignoreEmptyLines}
                          onChange={(e) => {
                            invalidateResults();
                            setIgnoreEmptyLines(e.target.checked);
                          }}
                        />
                        {t("action.ignoreEmptyLines")}
                      </label>
                    )}
                    <button
                      type="button"
                      className="hc-btn hc-btn--sm"
                      onClick={() => leftFileRef.current?.click()}
                    >
                      <FileUp size={13} aria-hidden="true" />
                      {t("action.import")}
                    </button>
                  </div>
                </div>
                <textarea
                  ref={batchLeftRef}
                  className={`hc-textarea hc-textarea--batch${softWrap ? " is-wrapped" : ""}`}
                  aria-label={t("panel.leftBatch")}
                  placeholder={
                    batchAlignMode === "manifest"
                      ? t("panel.placeholderBatchManifest")
                      : t("panel.placeholderBatchLine")
                  }
                  value={batchLeft}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => {
                    invalidateResults();
                    setBatchLeft(e.target.value);
                  }}
                  onSelect={(e) => {
                    const pos = utf16OffsetToPosition(
                      e.currentTarget.value,
                      e.currentTarget.selectionStart ?? 0,
                    );
                    setLeftCursor(pos);
                  }}
                />
                <div className="hc-panel-footer">
                  <span>
                    {t("batch.stats", {
                      lines: leftBatchStats.lines,
                      bytes: leftBatchStats.bytes,
                    })}
                  </span>
                </div>
              </div>

              {/* Batch B */}
              <div
                className={`hc-panel${dragTarget === "right" ? " is-dragover" : ""}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragTarget("right");
                }}
                onDragLeave={() => setDragTarget(null)}
                onDrop={handleDrop("right")}
              >
                <div className="hc-panel-header">
                  <div className="hc-panel-title-row">
                    <span className="hc-panel-title">{t("panel.rightBatch")}</span>
                    <span className="hc-badge">
                      Ln {rightCursor.line}, Col {rightCursor.column}
                    </span>
                  </div>
                  <div className="hc-panel-actions">
                    <label className="hc-checkbox-label">
                      <input
                        type="checkbox"
                        checked={softWrap}
                        onChange={(e) => setSoftWrap(e.target.checked)}
                      />
                      {t("action.softWrap")}
                    </label>
                    <button
                      type="button"
                      className="hc-btn hc-btn--sm"
                      onClick={() => rightFileRef.current?.click()}
                    >
                      <FileUp size={13} aria-hidden="true" />
                      {t("action.import")}
                    </button>
                  </div>
                </div>
                <textarea
                  ref={batchRightRef}
                  className={`hc-textarea hc-textarea--batch${softWrap ? " is-wrapped" : ""}`}
                  aria-label={t("panel.rightBatch")}
                  placeholder={
                    batchAlignMode === "manifest"
                      ? t("panel.placeholderBatchManifest")
                      : t("panel.placeholderBatchLine")
                  }
                  value={batchRight}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(e) => {
                    invalidateResults();
                    setBatchRight(e.target.value);
                  }}
                  onSelect={(e) => {
                    const pos = utf16OffsetToPosition(
                      e.currentTarget.value,
                      e.currentTarget.selectionStart ?? 0,
                    );
                    setRightCursor(pos);
                  }}
                />
                <div className="hc-panel-footer">
                  <span>
                    {t("batch.stats", {
                      lines: rightBatchStats.lines,
                      bytes: rightBatchStats.bytes,
                    })}
                  </span>
                </div>
              </div>
            </div>

            {/* Batch Results Matrix */}
            {batchResult && (
              <div className="hc-board">
                <div className="hc-filter-bar">
                  <div className="hc-filter-chips">
                    {(
                      [
                        { id: "ALL", count: batchResult.summary.total },
                        { id: "MATCH", count: batchResult.summary.match },
                        { id: "CHANGED", count: batchResult.summary.changed },
                        { id: "ONLY_LEFT", count: batchResult.summary.onlyLeft },
                        { id: "ONLY_RIGHT", count: batchResult.summary.onlyRight },
                        { id: "INVALID", count: batchResult.summary.invalid },
                      ] as const
                    ).map((chip) => (
                      <button
                        key={chip.id}
                        type="button"
                        className={`hc-chip${batchFilter === chip.id ? " is-active" : ""}`}
                        onClick={() => setBatchFilter(chip.id)}
                      >
                        {t(`batch.filter.${chip.id}`)} ({chip.count})
                      </button>
                    ))}
                  </div>

                  <div className="hc-toolbar-group">
                    <button
                      type="button"
                      className="hc-btn hc-btn--sm"
                      onClick={handleCopyBatchSummary}
                    >
                      <Copy size={13} aria-hidden="true" />
                      {t("action.copySummary")}
                    </button>
                    <button
                      type="button"
                      className="hc-btn hc-btn--sm"
                      onClick={() => handleExportBatch("json")}
                    >
                      <Download size={13} aria-hidden="true" />
                      {t("action.exportJson")}
                    </button>
                    <button
                      type="button"
                      className="hc-btn hc-btn--sm"
                      onClick={() => handleExportBatch("csv")}
                    >
                      <Download size={13} aria-hidden="true" />
                      {t("action.exportCsv")}
                    </button>
                  </div>
                </div>

                <div className="hc-table-wrap">
                  <table className="hc-table">
                    <thead>
                      <tr>
                        <th>{t("batch.col.key")}</th>
                        <th>{t("batch.col.status")}</th>
                        <th>{t("batch.col.algo")}</th>
                        <th>{t("batch.col.left")}</th>
                        <th>{t("batch.col.right")}</th>
                        <th>{t("batch.col.action")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredBatchRows.length === 0 ? (
                        <tr>
                          <td colSpan={6}>{t("batch.emptyRows")}</td>
                        </tr>
                      ) : (
                        filteredBatchRows.map((row) => {
                          const expanded = expandedRowIds.has(row.rowId);
                          const statusBadgeClass =
                            row.status === "MATCH"
                              ? "hc-badge--success"
                              : row.status === "CHANGED" || row.status === "INVALID"
                                ? "hc-badge--error"
                                : row.status === "ONLY_LEFT"
                                  ? "hc-badge--warning"
                                  : "hc-badge--info";
                          return (
                            <Fragment key={row.rowId}>
                              <tr>
                                <td>
                                  <code>{row.key}</code>
                                </td>
                                <td>
                                  <span className={`hc-badge ${statusBadgeClass}`}>
                                    {t(`batch.filter.${row.status}`)}
                                  </span>
                                </td>
                                <td>
                                  {row.leftAlgorithmLabel ??
                                    row.rightAlgorithmLabel ??
                                    "—"}
                                </td>
                                <td className="hc-mono-cell" title={row.leftDigestPreview ?? ""}>
                                  {row.leftDigestPreview ?? "—"}
                                </td>
                                <td className="hc-mono-cell" title={row.rightDigestPreview ?? ""}>
                                  {row.rightDigestPreview ?? "—"}
                                </td>
                                <td>
                                  {row.diagnostics ? (
                                    <button
                                      type="button"
                                      className="hc-btn hc-btn--xs"
                                      onClick={() => toggleRowExpanded(row.rowId)}
                                    >
                                      {expanded ? (
                                        <ChevronUp size={12} aria-hidden="true" />
                                      ) : (
                                        <ChevronDown size={12} aria-hidden="true" />
                                      )}
                                      {expanded
                                        ? t("action.collapseDiff")
                                        : t("action.expandDiff")}
                                    </button>
                                  ) : row.errorCode ? (
                                    <span className="hc-badge hc-badge--error">
                                      {formatRowErrorCode(row.errorCode)}
                                    </span>
                                  ) : (
                                    "—"
                                  )}
                                </td>
                              </tr>
                              {expanded && row.diagnostics && (
                                <tr className="hc-expanded-row">
                                  <td colSpan={6}>
                                    <div className="hc-diff-box">
                                      <div className="hc-banner-meta">
                                        <span className="hc-badge hc-badge--error">
                                          {t("diag.firstDiffPos")} #
                                          {row.diagnostics.firstDiffCharPosition}
                                        </span>
                                        {row.diagnostics.hamming && (
                                          <span className="hc-badge">
                                            {t("diag.hamming")}{" "}
                                            {row.diagnostics.hamming.hammingBits} /{" "}
                                            {row.diagnostics.hamming.totalBits} bits (
                                            {row.diagnostics.hamming.percentage}%)
                                          </span>
                                        )}
                                      </div>
                                      <div className="hc-diff-line">
                                        <span className="hc-diff-row-label">
                                          {t("diag.leftRow")}
                                        </span>
                                        <code className="hc-diff-code">
                                          {renderDiffLine(row.diagnostics, "left")}
                                        </code>
                                      </div>
                                      <div className="hc-diff-line">
                                        <span className="hc-diff-row-label">
                                          {t("diag.rightRow")}
                                        </span>
                                        <code className="hc-diff-code">
                                          {renderDiffLine(row.diagnostics, "right")}
                                        </code>
                                      </div>
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </Fragment>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </ToolPageLayout>
  );
}
