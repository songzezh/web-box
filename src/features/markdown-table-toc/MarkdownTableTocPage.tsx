/**
 * @file T-24 Markdown Table / TOC Generator workbench page (FEAT-T-24).
 *
 * Architecture & compliance:
 * - Pure local browser-memory execution via `src/utils/markdownTableToc/`.
 * - Zero persistence (no localStorage / sessionStorage / IndexedDB writes),
 *   zero external network requests, zero `dangerouslySetInnerHTML`, zero raw input logging.
 * - Strict DESIGN.md adherence: Viewport-First (no large visual page title), single-row
 *   compact toolbar with consistent height across modes, fixed-weight segmented controls,
 *   independent scroll containers with `scrollbar-gutter: stable`, fixed-size import modal,
 *   and Sticky Footer preservation.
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
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from "react";
import {
  AlertCircle,
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowLeftRight,
  ClipboardPaste,
  Columns3,
  Copy,
  Download,
  Eraser,
  Eye,
  FileCode2,
  FileText,
  Link2,
  ListTree,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { ToolPageLayout } from "../../components/Tools";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  MARKDOWN_TABLE_TOC_LIMITS,
  createEmptyTableModel,
  generateMarkdownTable,
  generateMarkdownToc,
  insertTocIntoMarkdown,
  parseDelimitedText,
  parseMarkdownTable,
  transposeTableModel,
  type DelimiterOption,
  type HeadingLevel,
  type MarkdownTableTocError,
  type TableAlignment,
  type TableFormatMode,
  type TableModel,
  type TocIndentSize,
  type TocListStyle,
} from "../../utils/markdownTableToc/index.ts";
import { useMarkdownTableTocTranslation } from "./i18n";
import { SAMPLE_TABLE_MODEL, SAMPLE_TOC_MARKDOWN } from "./sample";
import "./markdown-table-toc.css";

type WorkbenchMode = "table" | "toc";
type TableOutputView = "source" | "preview";
type ImportMode = "delimited" | "markdown";

const ALIGNMENT_CYCLE: TableAlignment[] = ["none", "left", "center", "right"];
const HEADING_LEVELS: HeadingLevel[] = [1, 2, 3, 4, 5, 6];

function formatByteSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function nextAlignment(current: TableAlignment): TableAlignment {
  const idx = ALIGNMENT_CYCLE.indexOf(current);
  return ALIGNMENT_CYCLE[(idx + 1) % ALIGNMENT_CYCLE.length];
}

function renderMultilineCellText(text: string) {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  if (lines.length === 1) return text;
  return lines.map((part, idx) => (
    <Fragment key={idx}>
      {idx > 0 && <br />}
      {part}
    </Fragment>
  ));
}

export default function MarkdownTableTocPage() {
  const copy = useCatalogTranslation();
  const { t } = useMarkdownTableTocTranslation();
  const { resolvedTheme } = useTheme();

  // Strictly in-memory state (zero persistence)
  const [mode, setMode] = useState<WorkbenchMode>("table");

  // --- Mode 1: Table state ---
  const [tableModel, setTableModel] = useState<TableModel>(() =>
    createEmptyTableModel(3, 2),
  );
  const [tableFormat, setTableFormat] = useState<TableFormatMode>("aligned");
  const [tableOutputView, setTableOutputView] =
    useState<TableOutputView>("source");
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importMode, setImportMode] = useState<ImportMode>("delimited");
  const [importDelimiter, setImportDelimiter] =
    useState<DelimiterOption>("auto");
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState<MarkdownTableTocError | null>(
    null,
  );

  // --- Mode 2: TOC state ---
  const [tocSource, setTocSource] = useState("");
  const [minLevel, setMinLevel] = useState<HeadingLevel>(1);
  const [maxLevel, setMaxLevel] = useState<HeadingLevel>(3);
  const [listStyle, setListStyle] = useState<TocListStyle>("-");
  const [indentSize, setIndentSize] = useState<TocIndentSize>(2);
  const [includeLinks, setIncludeLinks] = useState(true);
  const [isDragging, setIsDragging] = useState(false);
  const [tocFileError, setTocFileError] = useState<{
    code: MarkdownTableTocError["code"] | "FILE_READ_FAILED";
    maxBytes?: number;
  } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const gridContainerRef = useRef<HTMLDivElement | null>(null);
  const modalBodyRef = useRef<HTMLDivElement | null>(null);
  const pendingRevokesRef = useRef<Map<ReturnType<typeof setTimeout>, string>>(
    new Map(),
  );

  // Clean up any temporary Blob URLs on unmount
  useEffect(() => {
    const revokes = pendingRevokesRef.current;
    return () => {
      for (const [timerId, url] of revokes.entries()) {
        clearTimeout(timerId);
        URL.revokeObjectURL(url);
      }
      revokes.clear();
    };
  }, []);

  // Lock background scroll & handle Escape when import modal is open
  useEffect(() => {
    if (!importModalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e: globalThis.KeyboardEvent) => {
      if (e.key === "Escape") {
        setImportModalOpen(false);
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [importModalOpen]);

  // --- Derived Table Markdown ---
  const tableMarkdown = useMemo(
    () =>
      generateMarkdownTable(tableModel, {
        format: tableFormat,
        escapeNewlines: true,
      }),
    [tableModel, tableFormat],
  );

  // --- Derived TOC Outcome ---
  const deferredTocSource = useDeferredValue(tocSource);
  const tocOutcome = useMemo(
    () =>
      generateMarkdownToc(deferredTocSource, {
        minLevel,
        maxLevel,
        listStyle,
        indentSize,
        includeLinks,
      }),
    [
      deferredTocSource,
      minLevel,
      maxLevel,
      listStyle,
      indentSize,
      includeLinks,
    ],
  );

  const validToc = !tocFileError && tocOutcome.ok ? tocOutcome : null;
  const activeTocError =
    tocFileError ?? (!tocOutcome.ok ? tocOutcome.error : null);

  // --- Shared clipboard & download helpers ---
  const copyText = useCallback(
    async (
      text: string,
      successKey: "toastCopiedTable" | "toastCopiedToc" | "toastCopiedFullDoc",
    ) => {
      try {
        if (!navigator.clipboard?.writeText) {
          throw new Error("Clipboard unavailable");
        }
        await navigator.clipboard.writeText(text);
        toast.success(t(successKey));
      } catch {
        toast.error(t("toastCopyFailed"));
      }
    },
    [t],
  );

  const downloadMarkdown = useCallback(
    (content: string, filename: string) => {
      try {
        if (
          typeof URL === "undefined" ||
          typeof URL.createObjectURL !== "function"
        ) {
          throw new Error("Blob URL unavailable");
        }
        const blob = new Blob([content], {
          type: "text/markdown;charset=utf-8",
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
    },
    [t],
  );

  // --- Table editing handlers ---
  const handleHeaderChange = useCallback((colIdx: number, value: string) => {
    setTableModel((prev) => {
      const nextHeaders = [...prev.headers];
      nextHeaders[colIdx] = value;
      return { ...prev, headers: nextHeaders };
    });
  }, []);

  const handleCellChange = useCallback(
    (rowIdx: number, colIdx: number, value: string) => {
      setTableModel((prev) => {
        const nextRows = prev.rows.map((r, ri) =>
          ri === rowIdx ? r.map((c, ci) => (ci === colIdx ? value : c)) : r,
        );
        return { ...prev, rows: nextRows };
      });
    },
    [],
  );

  const handleCycleAlignment = useCallback((colIdx: number) => {
    setTableModel((prev) => {
      const nextAlignments = [...prev.alignments];
      nextAlignments[colIdx] = nextAlignment(nextAlignments[colIdx] ?? "none");
      return { ...prev, alignments: nextAlignments };
    });
  }, []);

  const handleAddRow = useCallback((afterRowIndex?: number) => {
    setTableModel((prev) => {
      if (prev.rows.length >= MARKDOWN_TABLE_TOC_LIMITS.maxRows) return prev;
      const blankRow = Array.from({ length: prev.headers.length }, () => "");
      const nextRows = [...prev.rows];
      if (afterRowIndex === undefined) {
        nextRows.push(blankRow);
      } else {
        nextRows.splice(afterRowIndex + 1, 0, blankRow);
      }
      return { ...prev, rows: nextRows };
    });
  }, []);

  const handleDeleteRow = useCallback((rowIdx: number) => {
    setTableModel((prev) => ({
      ...prev,
      rows: prev.rows.filter((_, i) => i !== rowIdx),
    }));
  }, []);

  const handleAddCol = useCallback(() => {
    setTableModel((prev) => {
      if (prev.headers.length >= MARKDOWN_TABLE_TOC_LIMITS.maxCols) return prev;
      const nextColNum = prev.headers.length + 1;
      return {
        headers: [...prev.headers, `Column ${nextColNum}`],
        alignments: [...prev.alignments, "none"],
        rows: prev.rows.map((r) => [...r, ""]),
      };
    });
  }, []);

  const handleDeleteCol = useCallback((colIdx: number) => {
    setTableModel((prev) => {
      if (prev.headers.length <= 1) return prev;
      return {
        headers: prev.headers.filter((_, i) => i !== colIdx),
        alignments: prev.alignments.filter((_, i) => i !== colIdx),
        rows: prev.rows.map((r) => r.filter((_, i) => i !== colIdx)),
      };
    });
  }, []);

  const handleTranspose = useCallback(() => {
    setTableModel((prev) => transposeTableModel(prev));
    toast.info(t("toastTableTransposed"));
  }, [t]);

  const handleLoadTableSample = useCallback(() => {
    setTableModel({
      headers: [...SAMPLE_TABLE_MODEL.headers],
      alignments: [...SAMPLE_TABLE_MODEL.alignments],
      rows: SAMPLE_TABLE_MODEL.rows.map((r) => [...r]),
    });
    toast.info(t("toastTableSampleLoaded"));
  }, [t]);

  const handleResetTable = useCallback(() => {
    setTableModel(createEmptyTableModel(3, 2));
    toast.info(t("toastTableReset"));
  }, [t]);

  // Enter jumps down to same column in next row (auto-adds row at bottom)
  const handleCellKeyDown = useCallback(
    (
      e: KeyboardEvent<HTMLInputElement>,
      rowIdx: number, // -1 for header
      colIdx: number,
    ) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      const targetRow = rowIdx + 1;
      if (targetRow >= tableModel.rows.length) {
        if (tableModel.rows.length >= MARKDOWN_TABLE_TOC_LIMITS.maxRows) return;
        handleAddRow();
      }
      requestAnimationFrame(() => {
        const nextInput =
          gridContainerRef.current?.querySelector<HTMLInputElement>(
            `input[data-cell="${targetRow}-${colIdx}"]`,
          );
        nextInput?.focus();
        nextInput?.select();
      });
    },
    [handleAddRow, tableModel.rows.length],
  );

  // Smart TSV/Excel multi-cell paste directly into any table cell
  const handleCellPaste = useCallback(
    (
      e: ClipboardEvent<HTMLInputElement>,
      startRow: number, // -1 for header
      startCol: number,
    ) => {
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (!text.includes("\t") && !text.includes("\n")) return;

      const parsed = parseDelimitedText(text, {
        delimiter: text.includes("\t") ? "tab" : "auto",
      });
      if (!parsed.ok) return;

      e.preventDefault();
      const pastedMatrix: string[][] = [
        parsed.model.headers,
        ...parsed.model.rows,
      ];
      const pasteRows = pastedMatrix.length;
      const pasteCols = parsed.model.headers.length;

      setTableModel((prev) => {
        const requiredCols = Math.min(
          MARKDOWN_TABLE_TOC_LIMITS.maxCols,
          Math.max(prev.headers.length, startCol + pasteCols),
        );
        const targetBodyRows =
          startRow === -1
            ? Math.max(prev.rows.length, pasteRows - 1)
            : Math.max(prev.rows.length, startRow + pasteRows);
        const cappedBodyRows = Math.min(
          MARKDOWN_TABLE_TOC_LIMITS.maxRows,
          targetBodyRows,
        );

        const nextHeaders = Array.from(
          { length: requiredCols },
          (_, c) => prev.headers[c] ?? `Column ${c + 1}`,
        );
        const nextAlignments: TableAlignment[] = Array.from(
          { length: requiredCols },
          (_, c) => prev.alignments[c] ?? "none",
        );
        const nextRows = Array.from({ length: cappedBodyRows }, (_, r) =>
          Array.from(
            { length: requiredCols },
            (_, c) => prev.rows[r]?.[c] ?? "",
          ),
        );

        for (let r = 0; r < pasteRows; r++) {
          const destRow = startRow + r;
          for (let c = 0; c < pasteCols; c++) {
            const destCol = startCol + c;
            if (destCol >= requiredCols) continue;
            const val = pastedMatrix[r][c] ?? "";
            if (destRow === -1) {
              nextHeaders[destCol] = val;
            } else if (destRow >= 0 && destRow < cappedBodyRows) {
              nextRows[destRow][destCol] = val;
            }
          }
        }

        return {
          headers: nextHeaders,
          alignments: nextAlignments,
          rows: nextRows,
        };
      });

      toast.info(
        t("toastTablePastedGrid", { rows: pasteRows, cols: pasteCols }),
      );
    },
    [t],
  );

  // --- Import modal handlers ---
  const openImportModal = useCallback(() => {
    setImportError(null);
    setImportModalOpen(true);
  }, []);

  const switchImportTab = useCallback((nextTab: ImportMode) => {
    setImportMode(nextTab);
    setImportError(null);
    if (modalBodyRef.current) {
      modalBodyRef.current.scrollTop = 0;
    }
  }, []);

  const handleConfirmImport = useCallback(() => {
    setImportError(null);
    const outcome =
      importMode === "delimited"
        ? parseDelimitedText(importText, { delimiter: importDelimiter })
        : parseMarkdownTable(importText);

    if (!outcome.ok) {
      setImportError(outcome.error);
      return;
    }

    setTableModel(outcome.model);
    setImportText("");
    setImportModalOpen(false);
    toast.success(
      t("toastTableImported", {
        rows: outcome.model.rows.length,
        cols: outcome.model.headers.length,
      }),
    );
  }, [importDelimiter, importMode, importText, t]);

  // --- TOC handlers ---
  const handleMinLevelChange = useCallback(
    (nextMin: HeadingLevel) => {
      setMinLevel(nextMin);
      if (nextMin > maxLevel) {
        setMaxLevel(nextMin);
      }
    },
    [maxLevel],
  );

  const handleMaxLevelChange = useCallback(
    (nextMax: HeadingLevel) => {
      setMaxLevel(nextMax);
      if (nextMax < minLevel) {
        setMinLevel(nextMax);
      }
    },
    [minLevel],
  );

  const handleLoadTocSample = useCallback(() => {
    setTocSource(SAMPLE_TOC_MARKDOWN);
    setTocFileError(null);
    toast.info(t("toastTocSampleLoaded"));
  }, [t]);

  const handleClearToc = useCallback(() => {
    if (!tocSource && !tocFileError) return;
    setTocSource("");
    setTocFileError(null);
    toast.info(t("toastTocCleared"));
  }, [tocFileError, tocSource, t]);

  const importLocalMarkdownFile = useCallback(
    (file: File) => {
      setTocFileError(null);
      if (file.size > MARKDOWN_TABLE_TOC_LIMITS.maxInputBytes) {
        setTocFileError({
          code: "INPUT_TOO_LARGE",
          maxBytes: MARKDOWN_TABLE_TOC_LIMITS.maxInputBytes,
        });
        return;
      }
      if (typeof FileReader !== "function") {
        setTocFileError({ code: "FILE_READ_FAILED" });
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result !== "string") {
          setTocFileError({ code: "FILE_READ_FAILED" });
          return;
        }
        setTocSource(reader.result);
        setTocFileError(null);
        toast.info(
          t("toastFileImported", {
            filename: file.name,
            size: formatByteSize(file.size),
          }),
        );
      };
      reader.onerror = () => {
        setTocFileError({ code: "FILE_READ_FAILED" });
      };
      reader.readAsText(file, "utf-8");
    },
    [t],
  );

  const handleFileInputChange = useCallback(
    (e: ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = "";
      if (file) importLocalMarkdownFile(file);
    },
    [importLocalMarkdownFile],
  );

  const handleDragOver = useCallback((e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "copy";
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: DragEvent<HTMLElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLElement>) => {
      e.preventDefault();
      setIsDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) importLocalMarkdownFile(file);
    },
    [importLocalMarkdownFile],
  );

  const renderErrorText = (
    err:
      | MarkdownTableTocError
      | {
          code: MarkdownTableTocError["code"] | "FILE_READ_FAILED";
          maxBytes?: number;
        },
  ): string => {
    switch (err.code) {
      case "INPUT_TOO_LARGE":
        return t("errorInputTooLarge", {
          max: formatByteSize(
            err.maxBytes ?? MARKDOWN_TABLE_TOC_LIMITS.maxInputBytes,
          ),
        });
      case "UNPAIRED_SURROGATE":
        return t("errorUnpairedSurrogate", {
          position: "position" in err ? (err.position ?? 1) : 1,
        });
      case "TABLE_DIMENSION_LIMIT":
        return t("errorTableDimensionLimit", {
          maxRows:
            "maxRows" in err
              ? (err.maxRows ?? MARKDOWN_TABLE_TOC_LIMITS.maxRows)
              : MARKDOWN_TABLE_TOC_LIMITS.maxRows,
          maxCols:
            "maxCols" in err
              ? (err.maxCols ?? MARKDOWN_TABLE_TOC_LIMITS.maxCols)
              : MARKDOWN_TABLE_TOC_LIMITS.maxCols,
        });
      case "EMPTY_INPUT":
        return t("errorEmptyInput");
      case "INVALID_TABLE_FORMAT":
        return t("errorInvalidTableFormat");
      case "INVALID_HEADING_RANGE":
        return t("errorInvalidHeadingRange");
      case "FILE_READ_FAILED":
        return t("errorFileReadFailed");
      case "INVALID_INPUT":
        return t("errorInvalidInput");
    }
  };

  const renderAlignmentIcon = (align: TableAlignment) => {
    switch (align) {
      case "left":
        return <AlignLeft size={13} aria-hidden="true" />;
      case "center":
        return <AlignCenter size={13} aria-hidden="true" />;
      case "right":
        return <AlignRight size={13} aria-hidden="true" />;
      case "none":
        return <Minus size={13} aria-hidden="true" />;
    }
  };

  const getAlignmentLabel = (align: TableAlignment): string => {
    switch (align) {
      case "left":
        return t("alignLeft");
      case "center":
        return t("alignCenter");
      case "right":
        return t("alignRight");
      case "none":
        return t("alignNone");
    }
  };

  const hasTocOutput = Boolean(validToc && validToc.markdown.length > 0);

  return (
    <ToolPageLayout
      title={copy.tool("markdown-table-toc", "name")}
      description={copy.tool("markdown-table-toc", "description")}
      className="mtt-page"
    >
      <Toaster position="bottom-right" theme={resolvedTheme} richColors />

      <div className="mtt-shell">
        {/* Top single-row compact toolbar */}
        <div className="mtt-toolbar" role="toolbar" aria-label={t("toolLabel")}>
          {/* Left: Mode segmented switcher */}
          <div className="mtt-toolbar-group">
            <div
              className="mtt-segmented"
              role="group"
              aria-label={t("modeSwitcherLabel")}
            >
              <button
                type="button"
                className={`mtt-seg-btn${mode === "table" ? " is-active" : ""}`}
                onClick={() => setMode("table")}
                aria-pressed={mode === "table"}
              >
                <Table2 size={14} aria-hidden="true" />
                <span>{t("modeTable")}</span>
              </button>
              <button
                type="button"
                className={`mtt-seg-btn${mode === "toc" ? " is-active" : ""}`}
                onClick={() => setMode("toc")}
                aria-pressed={mode === "toc"}
              >
                <ListTree size={14} aria-hidden="true" />
                <span>{t("modeToc")}</span>
              </button>
            </div>

            <span className="mtt-divider" aria-hidden="true" />

            {/* Middle: Mode-specific compact controls */}
            {mode === "table" ? (
              <>
                <div
                  className="mtt-segmented"
                  role="group"
                  aria-label={t("formatGroupLabel")}
                >
                  <button
                    type="button"
                    className={`mtt-seg-btn${tableFormat === "aligned" ? " is-active" : ""}`}
                    onClick={() => setTableFormat("aligned")}
                    aria-pressed={tableFormat === "aligned"}
                  >
                    <span>{t("formatAligned")}</span>
                  </button>
                  <button
                    type="button"
                    className={`mtt-seg-btn${tableFormat === "compact" ? " is-active" : ""}`}
                    onClick={() => setTableFormat("compact")}
                    aria-pressed={tableFormat === "compact"}
                  >
                    <span>{t("formatCompact")}</span>
                  </button>
                </div>

                <button
                  type="button"
                  className="mtt-btn"
                  onClick={openImportModal}
                >
                  <ClipboardPaste size={14} aria-hidden="true" />
                  <span>{t("actionImportData")}</span>
                </button>
              </>
            ) : (
              <>
                <label className="mtt-control-pair">
                  <span>{t("tocRangeLabel")}</span>
                  <select
                    className="mtt-select"
                    aria-label={`${t("tocRangeLabel")} min`}
                    value={minLevel}
                    onChange={(e) =>
                      handleMinLevelChange(
                        Number(e.target.value) as HeadingLevel,
                      )
                    }
                  >
                    {HEADING_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        H{lvl}
                      </option>
                    ))}
                  </select>
                  <span className="mtt-range-sep">~</span>
                  <select
                    className="mtt-select"
                    aria-label={`${t("tocRangeLabel")} max`}
                    value={maxLevel}
                    onChange={(e) =>
                      handleMaxLevelChange(
                        Number(e.target.value) as HeadingLevel,
                      )
                    }
                  >
                    {HEADING_LEVELS.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        H{lvl}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="mtt-control-pair">
                  <span>{t("tocStyleLabel")}</span>
                  <select
                    className="mtt-select"
                    aria-label={t("tocStyleLabel")}
                    value={listStyle}
                    onChange={(e) =>
                      setListStyle(e.target.value as TocListStyle)
                    }
                  >
                    <option value="-">-</option>
                    <option value="*">*</option>
                    <option value="1.">1.</option>
                  </select>
                </label>

                <label className="mtt-control-pair">
                  <span>{t("tocIndentLabel")}</span>
                  <select
                    className="mtt-select"
                    aria-label={t("tocIndentLabel")}
                    value={indentSize}
                    onChange={(e) =>
                      setIndentSize(Number(e.target.value) as TocIndentSize)
                    }
                  >
                    <option value={2}>{t("tocIndent2")}</option>
                    <option value={4}>{t("tocIndent4")}</option>
                  </select>
                </label>

                <button
                  type="button"
                  className={`mtt-btn${includeLinks ? " is-active" : ""}`}
                  onClick={() => setIncludeLinks((v) => !v)}
                  aria-pressed={includeLinks}
                  title={t("tocLinksTitle")}
                >
                  <Link2 size={14} aria-hidden="true" />
                  <span>{t("tocLinksToggle")}</span>
                </button>
              </>
            )}
          </div>

          {/* Right: Actions + Help */}
          <div className="mtt-toolbar-group">
            {mode === "table" ? (
              <>
                <button
                  type="button"
                  className="mtt-btn"
                  onClick={handleLoadTableSample}
                >
                  <Sparkles size={14} aria-hidden="true" />
                  <span>{t("actionSample")}</span>
                </button>
                <button
                  type="button"
                  className="mtt-btn"
                  onClick={handleResetTable}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  <span>{t("actionReset")}</span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="mtt-btn"
                  onClick={handleLoadTocSample}
                >
                  <Sparkles size={14} aria-hidden="true" />
                  <span>{t("actionSample")}</span>
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".md,.markdown,.txt,text/markdown,text/plain"
                  className="sr-only"
                  onChange={handleFileInputChange}
                />
                <button
                  type="button"
                  className="mtt-btn"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Upload size={14} aria-hidden="true" />
                  <span>{t("actionImportMd")}</span>
                </button>

                <button
                  type="button"
                  className="mtt-btn"
                  onClick={handleClearToc}
                  disabled={!tocSource && !tocFileError}
                >
                  <Eraser size={14} aria-hidden="true" />
                  <span>{t("actionClear")}</span>
                </button>
              </>
            )}

            <ToolHelpButton toolId="markdown-table-toc" />
          </div>
        </div>

        {/* TOC error banner */}
        {mode === "toc" && activeTocError && (
          <div className="mtt-error-banner" role="alert">
            <AlertCircle size={15} aria-hidden="true" />
            <span>
              {t("errorTitle")}: {renderErrorText(activeTocError)}
            </span>
          </div>
        )}

        {/* Mode 1: Visual Markdown Table Workbench */}
        {mode === "table" ? (
          <div className="mtt-workspace">
            {/* Left pane: Visual Table Editor */}
            <section className="mtt-pane" aria-label={t("tableEditorTitle")}>
              <div className="mtt-pane-header">
                <div className="mtt-pane-header-left">
                  <button
                    type="button"
                    className="mtt-btn"
                    onClick={() => handleAddRow()}
                    disabled={
                      tableModel.rows.length >=
                      MARKDOWN_TABLE_TOC_LIMITS.maxRows
                    }
                  >
                    <Plus size={14} aria-hidden="true" />
                    <span>{t("addRow")}</span>
                  </button>
                  <button
                    type="button"
                    className="mtt-btn"
                    onClick={handleAddCol}
                    disabled={
                      tableModel.headers.length >=
                      MARKDOWN_TABLE_TOC_LIMITS.maxCols
                    }
                  >
                    <Columns3 size={14} aria-hidden="true" />
                    <span>{t("addCol")}</span>
                  </button>
                  <button
                    type="button"
                    className="mtt-btn"
                    onClick={handleTranspose}
                  >
                    <ArrowLeftRight size={14} aria-hidden="true" />
                    <span>{t("transpose")}</span>
                  </button>
                </div>

                <div className="mtt-pane-header-right">
                  <span className="mtt-badge">
                    {t("tableDimensions", {
                      rows: tableModel.rows.length,
                      cols: tableModel.headers.length,
                    })}
                  </span>
                </div>
              </div>

              <div className="mtt-pane-body" ref={gridContainerRef}>
                <div className="mtt-grid-wrap">
                  <table className="mtt-grid-table">
                    <thead>
                      <tr>
                        <th className="mtt-grid-corner" aria-label="#" />
                        {tableModel.headers.map((header, colIdx) => {
                          const align = tableModel.alignments[colIdx] ?? "none";
                          return (
                            <th key={colIdx} className="mtt-grid-th">
                              <div className="mtt-col-header-box">
                                <div className="mtt-col-controls">
                                  <span className="mtt-col-index">
                                    C{colIdx + 1}
                                  </span>
                                  <div className="mtt-row-actions">
                                    <button
                                      type="button"
                                      className={`mtt-mini-btn${align !== "none" ? " is-active" : ""}`}
                                      onClick={() =>
                                        handleCycleAlignment(colIdx)
                                      }
                                      title={getAlignmentLabel(align)}
                                      aria-label={getAlignmentLabel(align)}
                                    >
                                      {renderAlignmentIcon(align)}
                                    </button>
                                    <button
                                      type="button"
                                      className="mtt-mini-btn is-danger"
                                      onClick={() => handleDeleteCol(colIdx)}
                                      disabled={tableModel.headers.length <= 1}
                                      title={t("deleteCol", {
                                        index: colIdx + 1,
                                      })}
                                      aria-label={t("deleteCol", {
                                        index: colIdx + 1,
                                      })}
                                    >
                                      <Trash2 size={13} aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                                <input
                                  type="text"
                                  className="mtt-cell-input"
                                  data-cell={`-1-${colIdx}`}
                                  value={header}
                                  placeholder={t("headerPlaceholder", {
                                    index: colIdx + 1,
                                  })}
                                  aria-label={t("headerPlaceholder", {
                                    index: colIdx + 1,
                                  })}
                                  onChange={(e) =>
                                    handleHeaderChange(colIdx, e.target.value)
                                  }
                                  onKeyDown={(e) =>
                                    handleCellKeyDown(e, -1, colIdx)
                                  }
                                  onPaste={(e) =>
                                    handleCellPaste(e, -1, colIdx)
                                  }
                                />
                              </div>
                            </th>
                          );
                        })}
                        <th className="mtt-row-actions-cell" aria-label="" />
                      </tr>
                    </thead>
                    <tbody>
                      {tableModel.rows.map((row, rowIdx) => (
                        <tr key={rowIdx}>
                          <td className="mtt-row-index-cell">{rowIdx + 1}</td>
                          {row.map((cell, colIdx) => (
                            <td key={colIdx}>
                              <input
                                type="text"
                                className="mtt-cell-input"
                                data-cell={`${rowIdx}-${colIdx}`}
                                value={cell}
                                placeholder={t("cellPlaceholder")}
                                aria-label={`Row ${rowIdx + 1} Col ${colIdx + 1}`}
                                onChange={(e) =>
                                  handleCellChange(
                                    rowIdx,
                                    colIdx,
                                    e.target.value,
                                  )
                                }
                                onKeyDown={(e) =>
                                  handleCellKeyDown(e, rowIdx, colIdx)
                                }
                                onPaste={(e) =>
                                  handleCellPaste(e, rowIdx, colIdx)
                                }
                              />
                            </td>
                          ))}
                          <td className="mtt-row-actions-cell">
                            <div className="mtt-row-actions">
                              <button
                                type="button"
                                className="mtt-mini-btn"
                                onClick={() => handleAddRow(rowIdx)}
                                disabled={
                                  tableModel.rows.length >=
                                  MARKDOWN_TABLE_TOC_LIMITS.maxRows
                                }
                                title={t("insertRowBelow")}
                                aria-label={t("insertRowBelow")}
                              >
                                <Plus size={13} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="mtt-mini-btn is-danger"
                                onClick={() => handleDeleteRow(rowIdx)}
                                title={t("deleteRow", { index: rowIdx + 1 })}
                                aria-label={t("deleteRow", {
                                  index: rowIdx + 1,
                                })}
                              >
                                <Trash2 size={13} aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="mtt-pane-footer">
                <span>{t("tableHint")}</span>
              </div>
            </section>

            {/* Right pane: Live Markdown Output & Rendered Preview */}
            <section className="mtt-pane" aria-label={t("outputSource")}>
              <div className="mtt-pane-header">
                <div className="mtt-pane-header-left">
                  <div className="mtt-segmented" role="group">
                    <button
                      type="button"
                      className={`mtt-seg-btn${tableOutputView === "source" ? " is-active" : ""}`}
                      onClick={() => setTableOutputView("source")}
                      aria-pressed={tableOutputView === "source"}
                    >
                      <FileCode2 size={13} aria-hidden="true" />
                      <span>{t("outputSource")}</span>
                    </button>
                    <button
                      type="button"
                      className={`mtt-seg-btn${tableOutputView === "preview" ? " is-active" : ""}`}
                      onClick={() => setTableOutputView("preview")}
                      aria-pressed={tableOutputView === "preview"}
                    >
                      <Eye size={13} aria-hidden="true" />
                      <span>{t("outputPreview")}</span>
                    </button>
                  </div>
                </div>

                <div className="mtt-pane-header-right">
                  <button
                    type="button"
                    className="mtt-btn is-primary"
                    onClick={() =>
                      void copyText(tableMarkdown, "toastCopiedTable")
                    }
                  >
                    <Copy size={13} aria-hidden="true" />
                    <span>{t("actionCopy")}</span>
                  </button>
                  <button
                    type="button"
                    className="mtt-btn"
                    onClick={() => downloadMarkdown(tableMarkdown, "table.md")}
                  >
                    <Download size={13} aria-hidden="true" />
                    <span>{t("actionDownloadMd")}</span>
                  </button>
                </div>
              </div>

              <div className="mtt-pane-body">
                {tableOutputView === "source" ? (
                  <textarea
                    className="mtt-code-area"
                    readOnly
                    value={tableMarkdown}
                    aria-label={t("outputSource")}
                    spellCheck={false}
                  />
                ) : (
                  <div className="mtt-preview-wrap">
                    <table className="mtt-preview-table">
                      <thead>
                        <tr>
                          {tableModel.headers.map((header, colIdx) => {
                            const align =
                              tableModel.alignments[colIdx] ?? "none";
                            return (
                              <th
                                key={colIdx}
                                style={
                                  align !== "none"
                                    ? { textAlign: align }
                                    : undefined
                                }
                              >
                                {renderMultilineCellText(header)}
                              </th>
                            );
                          })}
                        </tr>
                      </thead>
                      <tbody>
                        {tableModel.rows.map((row, rowIdx) => (
                          <tr key={rowIdx}>
                            {row.map((cell, colIdx) => {
                              const align =
                                tableModel.alignments[colIdx] ?? "none";
                              return (
                                <td
                                  key={colIdx}
                                  style={
                                    align !== "none"
                                      ? { textAlign: align }
                                      : undefined
                                  }
                                >
                                  {renderMultilineCellText(cell)}
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </section>
          </div>
        ) : (
          /* Mode 2: Markdown TOC Workbench */
          <div className="mtt-workspace">
            {/* Left pane: Markdown Source */}
            <section
              className={`mtt-pane${isDragging ? " is-dragging" : ""}`}
              aria-label={t("tocInputTitle")}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              <div className="mtt-pane-header">
                <div className="mtt-pane-header-left">
                  <FileText size={14} aria-hidden="true" />
                  <span className="mtt-pane-title">{t("tocInputTitle")}</span>
                </div>
                {isDragging && (
                  <span className="mtt-badge">{t("tocDropHint")}</span>
                )}
              </div>

              <div className="mtt-pane-body">
                <textarea
                  className="mtt-code-area is-wrap"
                  value={tocSource}
                  onChange={(e) => {
                    setTocSource(e.target.value);
                    setTocFileError(null);
                  }}
                  placeholder={t("tocInputPlaceholder")}
                  aria-label={t("tocInputTitle")}
                  spellCheck={false}
                />
              </div>

              <div className="mtt-pane-footer">
                <div className="mtt-stat-group">
                  <span>
                    {t("tocStatLines", {
                      count: validToc ? validToc.lineCount : 0,
                    })}
                  </span>
                  <span>
                    {t("tocStatHeadings", {
                      count: validToc ? validToc.headings.length : 0,
                    })}
                  </span>
                </div>
              </div>
            </section>

            {/* Right pane: Generated TOC Output */}
            <section className="mtt-pane" aria-label={t("tocOutputTitle")}>
              <div className="mtt-pane-header">
                <div className="mtt-pane-header-left">
                  <span className="mtt-badge">
                    {validToc && validToc.headings.length > 0
                      ? t("tocSummary", {
                          count: validToc.headings.length,
                          min: minLevel,
                          max: maxLevel,
                        })
                      : t("tocSummaryEmpty", {
                          min: minLevel,
                          max: maxLevel,
                        })}
                  </span>
                </div>

                <div className="mtt-pane-header-right">
                  <button
                    type="button"
                    className="mtt-btn is-primary"
                    disabled={!hasTocOutput}
                    onClick={() => {
                      if (!validToc) return;
                      void copyText(validToc.markdown, "toastCopiedToc");
                    }}
                  >
                    <Copy size={13} aria-hidden="true" />
                    <span>{t("actionCopyToc")}</span>
                  </button>
                  <button
                    type="button"
                    className="mtt-btn"
                    disabled={!hasTocOutput}
                    onClick={() => {
                      if (!validToc) return;
                      const fullDoc = insertTocIntoMarkdown(
                        tocSource,
                        validToc.markdown,
                      );
                      void copyText(fullDoc, "toastCopiedFullDoc");
                    }}
                  >
                    <FileText size={13} aria-hidden="true" />
                    <span>{t("actionCopyFullDoc")}</span>
                  </button>
                  <button
                    type="button"
                    className="mtt-btn"
                    disabled={!hasTocOutput}
                    onClick={() => {
                      if (!validToc) return;
                      downloadMarkdown(validToc.markdown, "toc.md");
                    }}
                  >
                    <Download size={13} aria-hidden="true" />
                    <span>{t("actionDownloadMd")}</span>
                  </button>
                </div>
              </div>

              <div className="mtt-pane-body">
                {hasTocOutput && validToc ? (
                  <textarea
                    className="mtt-code-area"
                    readOnly
                    value={validToc.markdown}
                    aria-label={t("tocOutputTitle")}
                    spellCheck={false}
                  />
                ) : (
                  <div className="mtt-empty-state">
                    <ListTree size={22} aria-hidden="true" />
                    <span>
                      {tocSource.trim().length === 0
                        ? t("tocEmptyInputHint")
                        : t("tocNoHeadingsHint", {
                            min: minLevel,
                            max: maxLevel,
                          })}
                    </span>
                  </div>
                )}
              </div>
            </section>
          </div>
        )}
      </div>

      {/* Fixed-size Import Modal for CSV / TSV / Markdown Table */}
      {importModalOpen && (
        <div
          className="mtt-modal-backdrop"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setImportModalOpen(false);
          }}
        >
          <div
            className="mtt-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mtt-import-modal-title"
          >
            <div className="mtt-modal-header">
              <h2 id="mtt-import-modal-title" className="mtt-modal-title">
                {t("importModalTitle")}
              </h2>
              <button
                type="button"
                className="mtt-mini-btn"
                onClick={() => setImportModalOpen(false)}
                aria-label={t("importCancel")}
              >
                <X size={16} aria-hidden="true" />
              </button>
            </div>

            <div className="mtt-modal-body" ref={modalBodyRef}>
              <div className="mtt-modal-controls">
                <div className="mtt-segmented" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={importMode === "delimited"}
                    className={`mtt-seg-btn${importMode === "delimited" ? " is-active" : ""}`}
                    onClick={() => switchImportTab("delimited")}
                  >
                    <span>{t("importTabDelimited")}</span>
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={importMode === "markdown"}
                    className={`mtt-seg-btn${importMode === "markdown" ? " is-active" : ""}`}
                    onClick={() => switchImportTab("markdown")}
                  >
                    <span>{t("importTabMarkdown")}</span>
                  </button>
                </div>

                {importMode === "delimited" && (
                  <label className="mtt-control-pair">
                    <span>{t("importDelimiterLabel")}</span>
                    <select
                      className="mtt-select"
                      value={importDelimiter}
                      onChange={(e) =>
                        setImportDelimiter(e.target.value as DelimiterOption)
                      }
                    >
                      <option value="auto">{t("delimiterAuto")}</option>
                      <option value="tab">{t("delimiterTab")}</option>
                      <option value="comma">{t("delimiterComma")}</option>
                      <option value="semicolon">
                        {t("delimiterSemicolon")}
                      </option>
                    </select>
                  </label>
                )}
              </div>

              {importError && (
                <div className="mtt-error-banner" role="alert">
                  <AlertCircle size={15} aria-hidden="true" />
                  <span>{renderErrorText(importError)}</span>
                </div>
              )}

              <textarea
                className="mtt-modal-textarea"
                value={importText}
                onChange={(e) => {
                  setImportText(e.target.value);
                  setImportError(null);
                }}
                placeholder={
                  importMode === "delimited"
                    ? t("importDelimitedPlaceholder")
                    : t("importMarkdownPlaceholder")
                }
                spellCheck={false}
              />
            </div>

            <div className="mtt-modal-footer">
              <button
                type="button"
                className="mtt-btn"
                onClick={() => setImportModalOpen(false)}
              >
                {t("importCancel")}
              </button>
              <button
                type="button"
                className="mtt-btn is-primary"
                onClick={handleConfirmImport}
              >
                <span>{t("importConfirm")}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </ToolPageLayout>
  );
}
