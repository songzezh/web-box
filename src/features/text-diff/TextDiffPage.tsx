/**
 * @file T-13 Text Diff Compare tool page (FEAT-T-13).
 *
 * Architecture & compliance:
 * - Pure local browser execution via `src/utils/diffTool/`.
 * - Zero uploads, zero console.log of input/output, zero localStorage / sessionStorage /
 *   IndexedDB writes.
 * - Content-First layout: no visual hero heading, single-row compact toolbar,
 *   collapsible dual-pane input area, Split & Unified views with inline diff highlights,
 *   `useDeferredValue` anti-jank computation, hunk navigation, Unified Diff copy/download,
 *   and Sticky Footer safety.
 */
import {
  useCallback,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Columns2,
  Copy,
  Download,
  Eraser,
  FileCode2,
  FileDiff,
  Rows3,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  DEFAULT_DIFF_OPTIONS,
  DIFF_TOOL_LIMITS,
  computeTextDiff,
  exportUnifiedDiff,
  measureInputMetrics,
  type DiffLine,
  type DiffOptions,
  type InlineSegment,
  type SplitRow,
} from "../../utils/diffTool/index.ts";
import {
  errorCodeToI18nKey,
  sideToI18nKey,
  useTextDiffTranslation,
} from "./i18n";
import { TEXT_DIFF_SAMPLE_LEFT, TEXT_DIFF_SAMPLE_RIGHT } from "./sample";
import "./text-diff.css";

type DiffViewMode = "split" | "unified";

type VisibleSplitEntry =
  | { kind: "row"; row: SplitRow; rowIndex: number }
  | { kind: "collapsed"; count: number; key: string };

type VisibleUnifiedEntry =
  | { kind: "line"; line: DiffLine; lineIndex: number }
  | { kind: "collapsed"; count: number; key: string };

const CHANGES_ONLY_CONTEXT = 2;

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function buildVisibleSplitEntries(
  rows: readonly SplitRow[],
  changesOnly: boolean,
): VisibleSplitEntry[] {
  if (!changesOnly) {
    return rows.map((row, rowIndex) => ({ kind: "row", row, rowIndex }));
  }

  const keep = new Uint8Array(rows.length);
  for (let i = 0; i < rows.length; i += 1) {
    if (rows[i].kind !== "unchanged") {
      const start = Math.max(0, i - CHANGES_ONLY_CONTEXT);
      const end = Math.min(rows.length - 1, i + CHANGES_ONLY_CONTEXT);
      for (let j = start; j <= end; j += 1) {
        keep[j] = 1;
      }
    }
  }

  const entries: VisibleSplitEntry[] = [];
  let hiddenRun = 0;
  let hiddenStart = 0;

  for (let i = 0; i < rows.length; i += 1) {
    if (keep[i]) {
      if (hiddenRun > 0) {
        entries.push({
          kind: "collapsed",
          count: hiddenRun,
          key: `split-col-${hiddenStart}`,
        });
        hiddenRun = 0;
      }
      entries.push({ kind: "row", row: rows[i], rowIndex: i });
    } else {
      if (hiddenRun === 0) hiddenStart = i;
      hiddenRun += 1;
    }
  }

  if (hiddenRun > 0) {
    entries.push({
      kind: "collapsed",
      count: hiddenRun,
      key: `split-col-${hiddenStart}`,
    });
  }

  return entries;
}

function buildVisibleUnifiedEntries(
  lines: readonly DiffLine[],
  changesOnly: boolean,
): VisibleUnifiedEntry[] {
  if (!changesOnly) {
    return lines.map((line, lineIndex) => ({ kind: "line", line, lineIndex }));
  }

  const keep = new Uint8Array(lines.length);
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].type !== "unchanged") {
      const start = Math.max(0, i - CHANGES_ONLY_CONTEXT);
      const end = Math.min(lines.length - 1, i + CHANGES_ONLY_CONTEXT);
      for (let j = start; j <= end; j += 1) {
        keep[j] = 1;
      }
    }
  }

  const entries: VisibleUnifiedEntry[] = [];
  let hiddenRun = 0;
  let hiddenStart = 0;

  for (let i = 0; i < lines.length; i += 1) {
    if (keep[i]) {
      if (hiddenRun > 0) {
        entries.push({
          kind: "collapsed",
          count: hiddenRun,
          key: `uni-col-${hiddenStart}`,
        });
        hiddenRun = 0;
      }
      entries.push({ kind: "line", line: lines[i], lineIndex: i });
    } else {
      if (hiddenRun === 0) hiddenStart = i;
      hiddenRun += 1;
    }
  }

  if (hiddenRun > 0) {
    entries.push({
      kind: "collapsed",
      count: hiddenRun,
      key: `uni-col-${hiddenStart}`,
    });
  }

  return entries;
}

function renderLineContent(line: DiffLine) {
  if (!line.inlineSegments || line.inlineSegments.length === 0) {
    return line.text.length > 0 ? line.text : "\u00A0";
  }

  return line.inlineSegments.map((seg: InlineSegment, idx: number) => {
    if (seg.type === "added") {
      return (
        <span key={idx} className="td-inline-add">
          {seg.text}
        </span>
      );
    }
    if (seg.type === "removed") {
      return (
        <span key={idx} className="td-inline-del">
          {seg.text}
        </span>
      );
    }
    return <span key={idx}>{seg.text}</span>;
  });
}

export default function TextDiffPage() {
  const copy = useCatalogTranslation();
  const { t } = useTextDiffTranslation();
  const { resolvedTheme } = useTheme();

  // Pure in-memory state; starts clean/empty (sample is only user-triggered).
  const [leftText, setLeftText] = useState("");
  const [rightText, setRightText] = useState("");
  const [viewMode, setViewMode] = useState<DiffViewMode>("split");
  const [options, setOptions] = useState<DiffOptions>(() => ({
    ...DEFAULT_DIFF_OPTIONS,
  }));
  const [changesOnly, setChangesOnly] = useState(false);
  const [inputsCollapsed, setInputsCollapsed] = useState(false);
  const [activeHunkIndex, setActiveHunkIndex] = useState<number>(-1);
  const [copiedPatch, setCopiedPatch] = useState(false);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );

  useEffect(() => {
    const revokes = pendingRevokesRef.current;
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      for (const [timerId, url] of revokes.entries()) {
        clearTimeout(timerId);
        URL.revokeObjectURL(url);
      }
      revokes.clear();
    };
  }, []);

  // Deferred computation prevents main-thread jank when editing/pasting large text
  const deferredLeft = useDeferredValue(leftText);
  const deferredRight = useDeferredValue(rightText);
  const deferredOptions = useDeferredValue(options);
  const isDeferredPending =
    deferredLeft !== leftText ||
    deferredRight !== rightText ||
    deferredOptions !== options;

  const leftMetrics = useMemo(
    () => measureInputMetrics(deferredLeft),
    [deferredLeft],
  );
  const rightMetrics = useMemo(
    () => measureInputMetrics(deferredRight),
    [deferredRight],
  );

  const diffOutcome = useMemo(
    () => computeTextDiff(deferredLeft, deferredRight, deferredOptions),
    [deferredLeft, deferredRight, deferredOptions],
  );

  const diffResult = diffOutcome.ok ? diffOutcome.result : null;
  const diffError = diffOutcome.ok ? null : diffOutcome.error;

  const hasChanges = Boolean(
    diffResult &&
    !diffResult.summary.isIdentical &&
    diffResult.hunks.length > 0,
  );

  const unifiedPatch = useMemo(() => {
    if (!diffResult || !hasChanges) return "";
    return exportUnifiedDiff(diffResult);
  }, [diffResult, hasChanges]);

  const visibleSplitEntries = useMemo(() => {
    if (!diffResult) return [];
    return buildVisibleSplitEntries(diffResult.splitRows, changesOnly);
  }, [diffResult, changesOnly]);

  const visibleUnifiedEntries = useMemo(() => {
    if (!diffResult) return [];
    return buildVisibleUnifiedEntries(diffResult.unifiedLines, changesOnly);
  }, [diffResult, changesOnly]);

  // Clamp active hunk index when diff result changes
  const effectiveHunkIndex = useMemo(() => {
    if (!diffResult || diffResult.hunks.length === 0) return -1;
    if (activeHunkIndex < 0) return 0;
    if (activeHunkIndex >= diffResult.hunks.length) {
      return diffResult.hunks.length - 1;
    }
    return activeHunkIndex;
  }, [activeHunkIndex, diffResult]);

  const scrollToHunk = useCallback((targetHunkIndex: number) => {
    const container = viewportRef.current;
    if (!container) return;
    const targetEl = container.querySelector<HTMLElement>(
      `[data-hunk-start="${targetHunkIndex}"]`,
    );
    if (targetEl && typeof targetEl.scrollIntoView === "function") {
      targetEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, []);

  const handlePrevHunk = useCallback(() => {
    if (!diffResult || diffResult.hunks.length === 0) return;
    const total = diffResult.hunks.length;
    const nextIdx =
      effectiveHunkIndex <= 0 ? total - 1 : effectiveHunkIndex - 1;
    setActiveHunkIndex(nextIdx);
    scrollToHunk(nextIdx);
  }, [diffResult, effectiveHunkIndex, scrollToHunk]);

  const handleNextHunk = useCallback(() => {
    if (!diffResult || diffResult.hunks.length === 0) return;
    const total = diffResult.hunks.length;
    const nextIdx =
      effectiveHunkIndex < 0 || effectiveHunkIndex >= total - 1
        ? 0
        : effectiveHunkIndex + 1;
    setActiveHunkIndex(nextIdx);
    scrollToHunk(nextIdx);
  }, [diffResult, effectiveHunkIndex, scrollToHunk]);

  const toggleOption = useCallback((key: keyof DiffOptions) => {
    setOptions((prev) => ({ ...prev, [key]: !prev[key] }));
    setActiveHunkIndex(0);
  }, []);

  const handleSwap = useCallback(() => {
    if (leftText === "" && rightText === "") return;
    setLeftText(rightText);
    setRightText(leftText);
    setActiveHunkIndex(0);
    toast.info(t("toastSwapped"));
  }, [leftText, rightText, t]);

  const handleLoadSample = useCallback(() => {
    setLeftText(TEXT_DIFF_SAMPLE_LEFT);
    setRightText(TEXT_DIFF_SAMPLE_RIGHT);
    setActiveHunkIndex(0);
    toast.info(t("toastSampleLoaded"));
  }, [t]);

  const isPristine =
    leftText === "" &&
    rightText === "" &&
    !options.ignoreWhitespace &&
    !options.ignoreCase &&
    !options.ignoreEmptyLines &&
    !changesOnly &&
    viewMode === "split";

  const handleClear = useCallback(() => {
    if (isPristine) return;
    setLeftText("");
    setRightText("");
    setOptions({ ...DEFAULT_DIFF_OPTIONS });
    setChangesOnly(false);
    setViewMode("split");
    setInputsCollapsed(false);
    setActiveHunkIndex(-1);
    setCopiedPatch(false);
    toast.info(t("toastCleared"));
  }, [isPristine, t]);

  const handleCopyPatch = useCallback(async () => {
    if (!unifiedPatch) return;
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard API unavailable");
      }
      await navigator.clipboard.writeText(unifiedPatch);
      setCopiedPatch(true);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedPatch(false), 1800);
      toast.success(t("toastPatchCopied"));
    } catch {
      toast.error(t("toastCopyFailed"));
    }
  }, [t, unifiedPatch]);

  const handleDownloadPatch = useCallback(() => {
    if (!unifiedPatch) return;
    const filename = "text-diff.patch";
    try {
      if (
        typeof URL === "undefined" ||
        typeof URL.createObjectURL !== "function"
      ) {
        throw new Error("Blob URL unavailable");
      }
      const blob = new Blob([unifiedPatch], {
        type: "text/x-diff;charset=utf-8",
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
      toast.success(t("toastPatchDownloaded", { filename }));
    } catch {
      toast.error(t("toastDownloadFailed"));
    }
  }, [t, unifiedPatch]);

  const errorMessage = useMemo(() => {
    if (!diffError || diffError.code === "EMPTY_BOTH_INPUTS") return null;
    const key = errorCodeToI18nKey(diffError.code);
    const side = t(sideToI18nKey(diffError.side));
    const maxSize = formatByteSize(
      diffError.maxBytes ?? DIFF_TOOL_LIMITS.maxInputBytes,
    );
    const maxLines = (
      diffError.maxLines ?? DIFF_TOOL_LIMITS.maxLines
    ).toLocaleString();
    return t(key, {
      side,
      maxSize,
      maxLines,
      position: diffError.position ?? 0,
    });
  }, [diffError, t]);

  return (
    <ToolPageLayout
      title={copy.tool("text-diff", "name")}
      description={copy.tool("text-diff", "description")}
      className="td-page"
    >
      <Toaster
        theme={resolvedTheme}
        position="bottom-right"
        richColors
        closeButton
      />

      <div className="td-shell">
        {/* Single-row compact toolbar (<= 44px on desktop) */}
        <div className="td-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          <div className="td-toolbar-group">
            <div
              className="td-segmented"
              role="group"
              aria-label={t("viewGroupLabel")}
            >
              <button
                type="button"
                className={`td-seg-btn${viewMode === "split" ? " is-active" : ""}`}
                onClick={() => setViewMode("split")}
                aria-pressed={viewMode === "split"}
                data-testid="td-view-split"
              >
                <Columns2 size={14} aria-hidden="true" />
                {t("viewSplit")}
              </button>
              <button
                type="button"
                className={`td-seg-btn${viewMode === "unified" ? " is-active" : ""}`}
                onClick={() => setViewMode("unified")}
                aria-pressed={viewMode === "unified"}
                data-testid="td-view-unified"
              >
                <Rows3 size={14} aria-hidden="true" />
                {t("viewUnified")}
              </button>
            </div>

            <span className="td-toolbar-divider" aria-hidden="true" />

            <button
              type="button"
              className={`td-btn td-btn--toggle${options.ignoreWhitespace ? " is-active" : ""}`}
              onClick={() => toggleOption("ignoreWhitespace")}
              aria-pressed={options.ignoreWhitespace}
              data-testid="td-opt-whitespace"
            >
              {t("optIgnoreWhitespace")}
            </button>
            <button
              type="button"
              className={`td-btn td-btn--toggle${options.ignoreCase ? " is-active" : ""}`}
              onClick={() => toggleOption("ignoreCase")}
              aria-pressed={options.ignoreCase}
              data-testid="td-opt-case"
            >
              {t("optIgnoreCase")}
            </button>
            <button
              type="button"
              className={`td-btn td-btn--toggle${options.ignoreEmptyLines ? " is-active" : ""}`}
              onClick={() => toggleOption("ignoreEmptyLines")}
              aria-pressed={options.ignoreEmptyLines}
              data-testid="td-opt-empty-lines"
            >
              {t("optIgnoreEmptyLines")}
            </button>
            <button
              type="button"
              className={`td-btn td-btn--toggle${changesOnly ? " is-active" : ""}`}
              onClick={() => setChangesOnly((prev) => !prev)}
              aria-pressed={changesOnly}
              data-testid="td-opt-changes-only"
            >
              {t("optChangesOnly")}
            </button>
          </div>

          <div className="td-toolbar-group">
            <button
              type="button"
              className="td-btn td-btn--ghost"
              onClick={() => setInputsCollapsed((prev) => !prev)}
              aria-expanded={!inputsCollapsed}
              data-testid="td-btn-toggle-inputs"
            >
              {inputsCollapsed ? (
                <ChevronDown size={14} aria-hidden="true" />
              ) : (
                <ChevronUp size={14} aria-hidden="true" />
              )}
              {inputsCollapsed
                ? t("actionExpandInputs")
                : t("actionCollapseInputs")}
            </button>

            <button
              type="button"
              className="td-btn td-btn--ghost"
              onClick={handleSwap}
              disabled={leftText === "" && rightText === ""}
              title={t("actionSwapTitle")}
              data-testid="td-btn-swap"
            >
              <ArrowLeftRight size={14} aria-hidden="true" />
              {t("actionSwap")}
            </button>

            <button
              type="button"
              className="td-btn td-btn--ghost"
              onClick={handleLoadSample}
              data-testid="td-btn-sample"
            >
              <FileCode2 size={14} aria-hidden="true" />
              {t("actionLoadSample")}
            </button>

            <button
              type="button"
              className="td-btn td-btn--ghost"
              onClick={handleClear}
              disabled={isPristine}
              data-testid="td-btn-clear"
            >
              <Eraser size={14} aria-hidden="true" />
              {t("actionClear")}
            </button>

            <ToolHelpButton toolId="text-diff" />
          </div>
        </div>

        {/* Collapsible dual-pane raw input area */}
        {!inputsCollapsed && (
          <div className="td-inputs-grid" data-testid="td-inputs-grid">
            <section className="td-input-pane" aria-label={t("leftTitle")}>
              <div className="td-pane-header">
                <span className="td-pane-title">{t("leftTitle")}</span>
                <span className="td-pane-metrics" data-testid="td-left-metrics">
                  {t("inputMetrics", {
                    lines: leftMetrics.lines.toLocaleString(),
                    bytes: formatByteSize(leftMetrics.utf8Bytes),
                  })}
                </span>
              </div>
              <textarea
                className="td-textarea"
                value={leftText}
                onChange={(e) => {
                  setLeftText(e.target.value);
                  setActiveHunkIndex(0);
                }}
                placeholder={t("leftPlaceholder")}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-label={t("leftTitle")}
                data-testid="td-input-left"
              />
            </section>

            <section className="td-input-pane" aria-label={t("rightTitle")}>
              <div className="td-pane-header">
                <span className="td-pane-title">{t("rightTitle")}</span>
                <span
                  className="td-pane-metrics"
                  data-testid="td-right-metrics"
                >
                  {t("inputMetrics", {
                    lines: rightMetrics.lines.toLocaleString(),
                    bytes: formatByteSize(rightMetrics.utf8Bytes),
                  })}
                </span>
              </div>
              <textarea
                className="td-textarea"
                value={rightText}
                onChange={(e) => {
                  setRightText(e.target.value);
                  setActiveHunkIndex(0);
                }}
                placeholder={t("rightPlaceholder")}
                spellCheck={false}
                autoCapitalize="off"
                autoCorrect="off"
                aria-label={t("rightTitle")}
                data-testid="td-input-right"
              />
            </section>
          </div>
        )}

        {/* Boundary / safety error banner */}
        {errorMessage && (
          <div
            className="td-error-bar"
            role="alert"
            aria-live="assertive"
            data-testid="td-error-bar"
          >
            <AlertCircle size={15} aria-hidden="true" />
            <span className="td-error-title">{t("errorTitle")}</span>
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Diff result workbench */}
        <section
          className="td-result-card"
          aria-label={t("diffResultRegion")}
          data-testid="td-result-card"
        >
          {/* Result summary & hunk navigation bar */}
          <div className="td-result-bar">
            <div className="td-summary-badges" data-testid="td-summary-badges">
              {diffResult ? (
                diffResult.summary.isIdentical ? (
                  <span className="td-stat-badge td-stat-badge--identical">
                    {t("summaryIdentical")}
                  </span>
                ) : (
                  <>
                    <span
                      className="td-stat-badge td-stat-badge--add"
                      data-testid="td-stat-added"
                    >
                      {t("summaryAdded", {
                        count: diffResult.summary.addedLines,
                      })}
                    </span>
                    <span
                      className="td-stat-badge td-stat-badge--del"
                      data-testid="td-stat-removed"
                    >
                      {t("summaryRemoved", {
                        count: diffResult.summary.removedLines,
                      })}
                    </span>
                    <span
                      className="td-stat-badge td-stat-badge--neutral"
                      data-testid="td-stat-hunks"
                    >
                      {t("summaryHunks", {
                        count: diffResult.summary.hunkCount,
                      })}
                    </span>
                  </>
                )
              ) : (
                <span className="td-stat-badge td-stat-badge--neutral">
                  {isDeferredPending ? t("summaryUpdating") : t("emptyTitle")}
                </span>
              )}
            </div>

            <div className="td-result-actions">
              {hasChanges && diffResult && (
                <>
                  <button
                    type="button"
                    className="td-btn td-btn--sm"
                    onClick={handlePrevHunk}
                    title={t("navPrevHunkTitle")}
                    data-testid="td-btn-prev-hunk"
                  >
                    <ChevronUp size={13} aria-hidden="true" />
                    {t("navPrevHunk")}
                  </button>
                  <span
                    className="td-hunk-counter"
                    data-testid="td-hunk-counter"
                  >
                    {t("navHunkCounter", {
                      current: effectiveHunkIndex + 1,
                      total: diffResult.hunks.length,
                    })}
                  </span>
                  <button
                    type="button"
                    className="td-btn td-btn--sm"
                    onClick={handleNextHunk}
                    title={t("navNextHunkTitle")}
                    data-testid="td-btn-next-hunk"
                  >
                    {t("navNextHunk")}
                    <ChevronDown size={13} aria-hidden="true" />
                  </button>
                  <span className="td-toolbar-divider" aria-hidden="true" />
                </>
              )}

              <button
                type="button"
                className="td-btn td-btn--sm"
                onClick={() => void handleCopyPatch()}
                disabled={!hasChanges}
                data-testid="td-btn-copy-patch"
              >
                {copiedPatch ? (
                  <Check size={13} aria-hidden="true" />
                ) : (
                  <Copy size={13} aria-hidden="true" />
                )}
                {t("actionCopyPatch")}
              </button>

              <button
                type="button"
                className="td-btn td-btn--sm"
                onClick={handleDownloadPatch}
                disabled={!hasChanges}
                data-testid="td-btn-download-patch"
              >
                <Download size={13} aria-hidden="true" />
                {t("actionDownloadPatch")}
              </button>
            </div>
          </div>

          {/* Diff content body */}
          {!diffResult ? (
            <div className="td-state-panel" data-testid="td-empty-state">
              <FileDiff size={24} aria-hidden="true" />
              <div className="td-state-title">{t("emptyTitle")}</div>
              <div className="td-state-desc">{t("emptyDesc")}</div>
            </div>
          ) : diffResult.summary.isIdentical ? (
            <div
              className="td-state-panel td-state-panel--identical"
              data-testid="td-identical-state"
            >
              <CheckCircle2 size={24} aria-hidden="true" />
              <div className="td-state-title">{t("identicalTitle")}</div>
              <div className="td-state-desc">{t("identicalDesc")}</div>
            </div>
          ) : (
            <div
              ref={viewportRef}
              className={`td-diff-viewport${inputsCollapsed ? " td-diff-viewport--expanded" : ""}`}
              data-testid="td-diff-viewport"
            >
              {viewMode === "split" ? (
                <table className="td-split-table" data-testid="td-split-table">
                  <colgroup>
                    <col style={{ width: "46px" }} />
                    <col style={{ width: "calc(50% - 46px)" }} />
                    <col style={{ width: "46px" }} />
                    <col style={{ width: "calc(50% - 46px)" }} />
                  </colgroup>
                  <tbody>
                    {visibleSplitEntries.map((entry) => {
                      if (entry.kind === "collapsed") {
                        return (
                          <tr key={entry.key} className="td-collapsed-row">
                            <td colSpan={4}>
                              {t("collapsedUnchanged", { count: entry.count })}
                            </td>
                          </tr>
                        );
                      }

                      const { row, rowIndex } = entry;
                      const hunkStartAttr =
                        row.hunkIndex !== null &&
                        diffResult.hunks[row.hunkIndex]?.splitStartRow ===
                          rowIndex
                          ? row.hunkIndex
                          : undefined;
                      const isActiveHunk =
                        hunkStartAttr !== undefined &&
                        hunkStartAttr === effectiveHunkIndex;

                      const leftCellClass = row.left
                        ? row.left.type === "removed"
                          ? "td-cell--removed"
                          : ""
                        : "td-cell--empty";
                      const leftGutterClass = row.left
                        ? row.left.type === "removed"
                          ? "td-gutter--removed"
                          : ""
                        : "td-cell--empty";

                      const rightCellClass = row.right
                        ? row.right.type === "added"
                          ? "td-cell--added"
                          : ""
                        : "td-cell--empty";
                      const rightGutterClass = row.right
                        ? row.right.type === "added"
                          ? "td-gutter--added"
                          : ""
                        : "td-cell--empty";

                      return (
                        <tr
                          key={rowIndex}
                          className={`td-split-row${isActiveHunk ? " is-active-hunk" : ""}`}
                          data-hunk-start={hunkStartAttr}
                        >
                          <td className={`td-gutter ${leftGutterClass}`}>
                            {row.left?.oldLineNumber ?? ""}
                          </td>
                          <td className={`td-code-cell ${leftCellClass}`}>
                            {row.left ? renderLineContent(row.left) : "\u00A0"}
                          </td>
                          <td
                            className={`td-gutter td-gutter--right-split ${rightGutterClass}`}
                          >
                            {row.right?.newLineNumber ?? ""}
                          </td>
                          <td className={`td-code-cell ${rightCellClass}`}>
                            {row.right
                              ? renderLineContent(row.right)
                              : "\u00A0"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              ) : (
                <table
                  className="td-unified-table"
                  data-testid="td-unified-table"
                >
                  <colgroup>
                    <col style={{ width: "46px" }} />
                    <col style={{ width: "46px" }} />
                    <col style={{ width: "24px" }} />
                    <col />
                  </colgroup>
                  <tbody>
                    {visibleUnifiedEntries.map((entry) => {
                      if (entry.kind === "collapsed") {
                        return (
                          <tr key={entry.key} className="td-collapsed-row">
                            <td colSpan={4}>
                              {t("collapsedUnchanged", { count: entry.count })}
                            </td>
                          </tr>
                        );
                      }

                      const { line, lineIndex } = entry;
                      const hunkStartAttr =
                        line.hunkIndex !== null &&
                        diffResult.hunks[line.hunkIndex]?.unifiedStartLine ===
                          lineIndex
                          ? line.hunkIndex
                          : undefined;
                      const isActiveHunk =
                        hunkStartAttr !== undefined &&
                        hunkStartAttr === effectiveHunkIndex;

                      const cellClass =
                        line.type === "added"
                          ? "td-cell--added"
                          : line.type === "removed"
                            ? "td-cell--removed"
                            : "";
                      const gutterClass =
                        line.type === "added"
                          ? "td-gutter--added"
                          : line.type === "removed"
                            ? "td-gutter--removed"
                            : "";
                      const prefixClass =
                        line.type === "added"
                          ? "td-prefix--added"
                          : line.type === "removed"
                            ? "td-prefix--removed"
                            : "td-prefix--unchanged";
                      const prefix =
                        line.type === "added"
                          ? "+"
                          : line.type === "removed"
                            ? "-"
                            : " ";

                      return (
                        <tr
                          key={lineIndex}
                          className={`td-unified-row${isActiveHunk ? " is-active-hunk" : ""}`}
                          data-hunk-start={hunkStartAttr}
                        >
                          <td className={`td-gutter ${gutterClass}`}>
                            {line.oldLineNumber ?? ""}
                          </td>
                          <td className={`td-gutter ${gutterClass}`}>
                            {line.newLineNumber ?? ""}
                          </td>
                          <td className={`td-prefix-cell ${prefixClass}`}>
                            {prefix}
                          </td>
                          <td className={`td-code-cell ${cellClass}`}>
                            {renderLineContent(line)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          )}
        </section>
      </div>
    </ToolPageLayout>
  );
}
