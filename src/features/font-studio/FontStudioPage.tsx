/**
 * @file Font Studio workbench page (/design/font-studio) — Phase 1:
 * Dual-mode Folder & Single/Multi-File loading, font-studio.meta.json instant
 * indexing + chunked background verification, LRU lazy parsing (max 12 FontFaces),
 * dual-tab left sidebar (Files | Inspector), 4-view zero-jitter right stage,
 * standalone GlyphCanvas vector inspector with SVG export, and pure in-memory
 * handoff to Typography Lab.
 *
 * 字体工坊主页面：遵循 DESIGN.md 内容优先与零布局抖动规范，严格纯内存运行（零上传、零持久化）。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowUpRight,
  Download,
  FilePlus2,
  FolderOpen,
  Moon,
  RotateCcw,
  Sun,
  TriangleAlert,
  Upload,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  FONT_STUDIO_META_FILENAME,
  type DirectoryScanProgress,
  type FontDocument,
  type FontMetaEntry,
  type FontNodeLoadError,
  type FontStudioToTypographyState,
  type FontStudioViewTab,
  type FontSyncStatus,
  type FontTreeNode,
} from "../../types/fontStudio";
import {
  fontDocumentLruCache,
  loadFontFile,
} from "../../utils/fontStudio/fontParser";
import {
  buildDirectoryMetadata,
  buildFontTreeFromEntries,
  collectFromWebkitDirectoryInput,
  inferFormatFromFileName,
  inspectDroppedDataTransfer,
  isDirectoryPickerSupported,
  isSupportedFontFileName,
  mergeDocumentSummaryIntoEntry,
  pickDirectoryWithFsAccess,
  reconcileDirectoryChunked,
  type CollectedDirectorySource,
} from "../../utils/fontStudio/directoryScanner";
import { downloadBlob } from "../../utils/browser/fileExport";
import FontSidebar, { type FontSidebarTab } from "./components/FontSidebar";
import LiveTesterView from "./components/LiveTesterView";
import GlyphMapView from "./components/GlyphMapView";
import GlyphCanvas from "./components/GlyphCanvas";
import TablesView from "./components/TablesView";
import { useFontStudioTranslation } from "./i18n";
import "./font-studio.css";

function pickDefaultGlyphIndex(doc: FontDocument): number | null {
  if (!doc.vectorSupported || doc.metrics.glyphCount === 0) return null;
  const preferred = [0x0041, 0x0061, 0x4e2d, 0x6c38];
  for (const cp of preferred) {
    const matches = doc.searchGlyphs(
      `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`,
    );
    if (matches.length > 0) return matches[0];
  }
  return doc.metrics.glyphCount > 1 ? 1 : 0;
}

function findFirstSelectableFont(
  nodes: readonly FontTreeNode[],
): FontTreeNode | null {
  for (const node of nodes) {
    if (node.type === "font" && node.syncStatus !== "missing") return node;
    if (node.type === "directory" && node.children) {
      const found = findFirstSelectableFont(node.children);
      if (found) return found;
    }
  }
  return null;
}

export default function FontStudioPage() {
  const copy = useCatalogTranslation();
  const { t } = useFontStudioTranslation();
  const { resolvedTheme } = useTheme();
  const navigate = useNavigate();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dirInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const scanAbortRef = useRef<AbortController | null>(null);
  const activeLoadTokenRef = useRef(0);

  // In-memory directory & file index refs (for fast async lookups without stale closures)
  const entriesByPathRef = useRef<Map<string, FontMetaEntry>>(new Map());
  const filesByPathRef = useRef<Map<string, File>>(new Map());
  const statusByPathRef = useRef<Map<string, FontSyncStatus>>(new Map());

  // Strictly pure in-memory UI state (zero persistence)
  const [rootName, setRootName] = useState("");
  const [isFolderMode, setIsFolderMode] = useState(false);
  const [tree, setTree] = useState<FontTreeNode[]>([]);
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [loadingPath, setLoadingPath] = useState<string | null>(null);
  const [activeDoc, setActiveDoc] = useState<FontDocument | null>(null);
  const [loadErrorsByPath, setLoadErrorsByPath] = useState<
    Record<string, FontNodeLoadError>
  >({});

  const [sidebarTab, setSidebarTab] = useState<FontSidebarTab>("files");
  const [activeView, setActiveView] = useState<FontStudioViewTab>("tester");
  const [previewTheme, setPreviewTheme] = useState<"light" | "dark">(() =>
    resolvedTheme === "dark" ? "dark" : "light",
  );
  const [isDragging, setIsDragging] = useState(false);

  const [scanProgress, setScanProgress] =
    useState<DirectoryScanProgress | null>(null);
  const [hasMetadataDiff, setHasMetadataDiff] = useState(false);
  const [syncStats, setSyncStats] = useState<{
    total: number;
    verified: number;
    added: number;
    modified: number;
    missing: number;
  } | null>(null);

  const [axisValuesByPath, setAxisValuesByPath] = useState<
    Record<string, Record<string, number>>
  >({});
  const [featuresByPath, setFeaturesByPath] = useState<
    Record<string, Record<string, boolean>>
  >({});
  const [selectedGlyphByPath, setSelectedGlyphByPath] = useState<
    Record<string, number | null>
  >({});

  const rebuildTreeFromRefs = useCallback(() => {
    setTree(
      buildFontTreeFromEntries(
        Array.from(entriesByPathRef.current.values()),
        filesByPathRef.current,
        statusByPathRef.current,
      ),
    );
  }, []);

  /**
   * Lazily parse & cache a font node on demand via FontLruCache (max 12 FontFaces).
   * Backfills parsed summary into entriesByPath so exported font-studio.meta.json stays rich.
   */
  const activateFontByPath = useCallback(
    async (
      relPath: string,
      explicitFile?: File,
      options?: { forceReload?: boolean },
    ) => {
      const status = statusByPathRef.current.get(relPath);
      if (status === "missing") return;

      setSelectedPath(relPath);
      if (!options?.forceReload) {
        const cachedDoc = fontDocumentLruCache.get(relPath);
        if (cachedDoc) {
          setActiveDoc(cachedDoc);
          setLoadingPath(null);
          return;
        }
      }

      // Immediately clear previous valid font so stale data never lingers during load or error
      setActiveDoc(null);

      const file = explicitFile ?? filesByPathRef.current.get(relPath);
      if (!file) {
        // Still verifying metadata-only node; wait for real file handle
        return;
      }

      const token = ++activeLoadTokenRef.current;
      setLoadingPath(relPath);

      try {
        const doc = await loadFontFile(file);
        if (activeLoadTokenRef.current !== token) {
          // Newer selection superseded this load; still cache it in LRU for instant back-nav
          fontDocumentLruCache.set(relPath, doc);
          return;
        }

        fontDocumentLruCache.set(relPath, doc);
        setActiveDoc(doc);
        setLoadingPath(null);
        // Clear any previous error state for this node upon successful load/retry
        setLoadErrorsByPath((prev) => {
          if (!prev[relPath]) return prev;
          const next = { ...prev };
          delete next[relPath];
          return next;
        });

        // Initialize per-font axes/features/glyph selection if first time
        setAxisValuesByPath((prev) => {
          if (prev[relPath]) return prev;
          const defaults: Record<string, number> = {};
          for (const axis of doc.axes) {
            defaults[axis.tag] = axis.defaultValue;
          }
          return { ...prev, [relPath]: defaults };
        });
        setFeaturesByPath((prev) =>
          prev[relPath] ? prev : { ...prev, [relPath]: {} },
        );
        setSelectedGlyphByPath((prev) =>
          prev[relPath] !== undefined
            ? prev
            : { ...prev, [relPath]: pickDefaultGlyphIndex(doc) },
        );

        // Backfill rich summary into in-memory metadata index
        const existingEntry = entriesByPathRef.current.get(relPath);
        if (existingEntry) {
          entriesByPathRef.current.set(
            relPath,
            mergeDocumentSummaryIntoEntry(existingEntry, doc),
          );
          rebuildTreeFromRefs();
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        setLoadErrorsByPath((prev) => ({
          ...prev,
          [relPath]: { status: "error", reason },
        }));
        if (activeLoadTokenRef.current === token) {
          setActiveDoc(null);
          setLoadingPath(null);
        }
        toast.error(t("loadedPartialError", { name: file.name, reason }));
      }
    },
    [rebuildTreeFromRefs, t],
  );

  /**
   * Process a collected folder source:
   * 1) Instant-render from font-studio.meta.json if present
   * 2) Chunked background scan & reconcile against real files (cancellable)
   */
  const runDirectorySource = useCallback(
    async (source: CollectedDirectorySource) => {
      scanAbortRef.current?.abort();
      const controller = new AbortController();
      scanAbortRef.current = controller;

      // Clear previous non-pinned LRU entries for clean memory footprint
      fontDocumentLruCache.clear();
      entriesByPathRef.current = new Map();
      filesByPathRef.current = new Map();
      statusByPathRef.current = new Map();

      setRootName(source.rootName);
      setIsFolderMode(true);
      setActiveDoc(null);
      setSelectedPath(null);
      setLoadErrorsByPath({});
      setSidebarTab("files");
      setHasMetadataDiff(false);
      setSyncStats(null);

      // Step 1: Instant-load from cached font-studio.meta.json if valid
      if (source.cachedMetadata && source.cachedMetadata.entries.length > 0) {
        for (const entry of source.cachedMetadata.entries) {
          entriesByPathRef.current.set(entry.relativePath, entry);
          statusByPathRef.current.set(entry.relativePath, "cached");
        }
        rebuildTreeFromRefs();
        toast.success(
          t("loadedFolderMetaInstant", {
            count: source.cachedMetadata.entries.length,
          }),
        );
      }

      // Step 2: Background collecting + chunked reconciliation
      setScanProgress({
        phase: "collecting",
        scanned: 0,
        total: source.cachedMetadata?.totalFonts ?? 0,
        verified: 0,
        added: 0,
        modified: 0,
        missing: 0,
      });

      const realFiles = await source.collectRealFiles((count) => {
        setScanProgress((prev) =>
          prev ? { ...prev, phase: "collecting", scanned: count } : null,
        );
      }, controller.signal);

      if (controller.signal.aborted) {
        setScanProgress(null);
        return;
      }

      if (realFiles.length === 0 && !source.cachedMetadata) {
        setScanProgress(null);
        setTree([]);
        toast.error(t("folderNoFonts"));
        return;
      }

      const result = await reconcileDirectoryChunked({
        rootName: source.rootName,
        cachedMetadata: source.cachedMetadata,
        realFiles,
        chunkSize: 40,
        signal: controller.signal,
        onProgress: (progress) => setScanProgress(progress),
      });

      if (controller.signal.aborted) {
        setScanProgress(null);
        return;
      }

      entriesByPathRef.current = result.entriesByPath;
      filesByPathRef.current = result.filesByPath;
      statusByPathRef.current = result.statusByPath;
      setTree(result.tree);
      setHasMetadataDiff(result.hasDiff);
      setSyncStats(result.stats);
      setScanProgress(null);

      // Notify sync outcome
      if (result.hasMetadataFile) {
        if (result.hasDiff) {
          toast.info(
            t("folderVerifiedDiff", {
              total: result.stats.total,
              added: result.stats.added,
              modified: result.stats.modified,
              missing: result.stats.missing,
            }),
          );
        } else {
          toast.success(
            t("folderVerifiedClean", { count: result.stats.verified }),
          );
        }
      } else {
        toast.success(t("folderScannedDone", { count: result.stats.total }));
      }

      // Auto-select and lazy-load the first valid font if none selected yet
      const firstFont = findFirstSelectableFont(result.tree);
      if (firstFont) {
        void activateFontByPath(firstFont.relativePath, firstFont.fileRef);
      }
    },
    [activateFontByPath, rebuildTreeFromRefs, t],
  );

  /**
   * Append single or multiple font files into the in-memory workspace tree.
   */
  const handleSingleFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList).filter((f) =>
        isSupportedFontFileName(f.name),
      );
      if (files.length === 0) return;

      if (!rootName) {
        setRootName(t("singleFilesRoot"));
        setIsFolderMode(false);
      }

      let lastPath: string | null = null;
      let lastFile: File | undefined;

      for (const file of files) {
        const relPath = file.name;
        entriesByPathRef.current.set(relPath, {
          relativePath: relPath,
          fileName: file.name,
          fileSize: file.size,
          lastModified: file.lastModified,
          format: inferFormatFromFileName(file.name),
        });
        filesByPathRef.current.set(relPath, file);
        statusByPathRef.current.set(relPath, "verified");
        lastPath = relPath;
        lastFile = file;
      }

      rebuildTreeFromRefs();
      toast.success(t("loadedSuccess", { count: files.length }));

      if (lastPath && lastFile) {
        await activateFontByPath(lastPath, lastFile);
      }
    },
    [activateFontByPath, rebuildTreeFromRefs, rootName, t],
  );

  // Full-window drag & drop support (handles both folders and individual files)
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes("Files")) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsDragging(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes("Files")) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes("Files")) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setIsDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsDragging(false);
      if (!e.dataTransfer) return;
      void (async () => {
        const payload = await inspectDroppedDataTransfer(e.dataTransfer!);
        if (!payload) return;
        if (payload.kind === "directory") {
          await runDirectorySource(payload.source);
        } else {
          await handleSingleFiles(payload.files);
        }
      })();
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [handleSingleFiles, runDirectorySource]);

  // Abort any running directory scan on unmount
  useEffect(() => {
    return () => {
      scanAbortRef.current?.abort();
    };
  }, []);

  async function handleOpenFolderClick() {
    if (isDirectoryPickerSupported()) {
      try {
        const source = await pickDirectoryWithFsAccess();
        if (source) {
          await runDirectorySource(source);
        }
      } catch (err) {
        const reason = err instanceof Error ? err.message : String(err);
        toast.error(reason);
      }
      return;
    }
    dirInputRef.current?.click();
  }

  async function handleDirInputChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      const source = await collectFromWebkitDirectoryInput(e.target.files);
      if (source) {
        await runDirectorySource(source);
      }
    }
    e.target.value = "";
  }

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      void handleSingleFiles(e.target.files);
    }
    e.target.value = "";
  }

  function handleCancelScan() {
    scanAbortRef.current?.abort();
    setScanProgress(null);
  }

  function handleExportMetadata() {
    const metadata = buildDirectoryMetadata(
      rootName || "Fonts",
      entriesByPathRef.current.values(),
      statusByPathRef.current,
    );
    const json = JSON.stringify(metadata, null, 2);
    downloadBlob(
      new Blob([json], { type: "application/json;charset=utf-8" }),
      FONT_STUDIO_META_FILENAME,
    );
    setHasMetadataDiff(false);
    toast.success(t("exportedMetadataToast", { count: metadata.totalFonts }));
  }

  function handleTryInTypography() {
    if (!activeDoc || !selectedPath) return;
    // Pin in LRU cache so document.fonts keeps this FontFace registered across navigation
    fontDocumentLruCache.pin(selectedPath);
    const state: FontStudioToTypographyState = {
      source: "font-studio",
      fontFamily: activeDoc.runtimeFamilyName,
      displayName: activeDoc.metadata.familyName,
      isMonoHint: Boolean(activeDoc.metrics.isFixedPitch),
    };
    navigate("/design/typography", { state });
  }

  const activeAxes = useMemo(
    () => (selectedPath ? (axisValuesByPath[selectedPath] ?? {}) : {}),
    [selectedPath, axisValuesByPath],
  );
  const activeFeatures = useMemo(
    () => (selectedPath ? (featuresByPath[selectedPath] ?? {}) : {}),
    [selectedPath, featuresByPath],
  );
  const activeGlyphIndex = selectedPath
    ? (selectedGlyphByPath[selectedPath] ?? null)
    : null;

  const activeGlyphModel = useMemo(() => {
    if (!activeDoc || activeGlyphIndex === null) return null;
    return activeDoc.getGlyphAt(activeGlyphIndex);
  }, [activeDoc, activeGlyphIndex]);

  const fontVariationSettings = useMemo(() => {
    if (!activeDoc || activeDoc.axes.length === 0) return undefined;
    return activeDoc.axes
      .map(
        (axis) => `"${axis.tag}" ${activeAxes[axis.tag] ?? axis.defaultValue}`,
      )
      .join(", ");
  }, [activeDoc, activeAxes]);

  const fontFeatureSettings = useMemo(() => {
    const enabled = Object.entries(activeFeatures)
      .filter(([, on]) => on)
      .map(([tag]) => `"${tag}" 1`);
    return enabled.length > 0 ? enabled.join(", ") : undefined;
  }, [activeFeatures]);

  function handleAxisChange(tag: string, value: number) {
    if (!selectedPath) return;
    setAxisValuesByPath((prev) => ({
      ...prev,
      [selectedPath]: {
        ...(prev[selectedPath] ?? {}),
        [tag]: value,
      },
    }));
  }

  function handleResetAxes() {
    if (!activeDoc || !selectedPath) return;
    const defaults: Record<string, number> = {};
    for (const axis of activeDoc.axes) {
      defaults[axis.tag] = axis.defaultValue;
    }
    setAxisValuesByPath((prev) => ({
      ...prev,
      [selectedPath]: defaults,
    }));
    toast.success(t("resetAxesDone"));
  }

  function handleToggleFeature(tag: string) {
    if (!selectedPath) return;
    setFeaturesByPath((prev) => {
      const current = prev[selectedPath] ?? {};
      return {
        ...prev,
        [selectedPath]: {
          ...current,
          [tag]: !current[tag],
        },
      };
    });
  }

  function handleSelectGlyph(index: number) {
    if (!selectedPath) return;
    setSelectedGlyphByPath((prev) => ({
      ...prev,
      [selectedPath]: index,
    }));
    setActiveView("inspector");
  }

  const hasWorkspaceContent = tree.length > 0 || Boolean(scanProgress);
  const isScanning =
    scanProgress &&
    (scanProgress.phase === "collecting" || scanProgress.phase === "verifying");
  const canExportMetadata = isFolderMode && tree.length > 0 && !isScanning;

  const syncBadgeLabel = useMemo(() => {
    if (!isFolderMode) return null;
    if (scanProgress?.phase === "collecting") {
      return t("syncCollectingBadge", { count: scanProgress.scanned });
    }
    if (scanProgress?.phase === "verifying") {
      return t("syncVerifyingBadge", {
        scanned: scanProgress.scanned,
        total: scanProgress.total,
      });
    }
    if (syncStats) {
      if (hasMetadataDiff) {
        return t("syncDiffBadge", {
          count: syncStats.total,
          added: syncStats.added,
          modified: syncStats.modified,
          missing: syncStats.missing,
        });
      }
      return t("syncVerifiedBadge", { count: syncStats.verified });
    }
    return null;
  }, [hasMetadataDiff, isFolderMode, scanProgress, syncStats, t]);

  return (
    <ToolPageLayout
      title={copy.tool("font-studio", "name")}
      description={copy.tool("font-studio", "description")}
      className="fs-page"
    >
      <Toaster position="bottom-right" theme={resolvedTheme} richColors />

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".ttf,.otf,.woff,.woff2"
        className="sr-only"
        aria-label={t("openFonts")}
        onChange={handleFileInputChange}
      />
      <input
        ref={dirInputRef}
        type="file"
        multiple
        className="sr-only"
        aria-label={t("openFolder")}
        {...({ webkitdirectory: "", directory: "" } as Record<string, string>)}
        onChange={(e) => {
          void handleDirInputChange(e);
        }}
      />

      {isDragging && (
        <div className="fs-drag-overlay" role="status">
          <div className="fs-drag-overlay-card">
            <Upload size={28} aria-hidden="true" />
            <span>{t("dropActiveOverlay")}</span>
          </div>
        </div>
      )}

      <div className="fs-workspace">
        {/* Top Single-Row Compact Toolbar */}
        <div className="fs-toolbar">
          <div className="fs-toolbar-left">
            <button
              type="button"
              className="fs-btn fs-btn--primary"
              onClick={() => {
                void handleOpenFolderClick();
              }}
            >
              <FolderOpen size={14} aria-hidden="true" />
              {t("openFolder")}
            </button>

            <button
              type="button"
              className="fs-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              <FilePlus2 size={14} aria-hidden="true" />
              {t("openFonts")}
            </button>

            {activeDoc && (
              <span
                className="fs-font-pill is-active"
                title={`${activeDoc.metadata.fullName} (${activeDoc.fileName})`}
              >
                <span className="fs-font-pill-name">
                  {activeDoc.metadata.familyName}
                </span>
                <span className="fs-format-badge">
                  {activeDoc.format.toUpperCase()}
                </span>
                {activeDoc.axes.length > 0 && (
                  <span className="fs-format-badge fs-format-badge--vf">
                    {t("variableBadge")}
                  </span>
                )}
              </span>
            )}

            {syncBadgeLabel && (
              <span className="fs-sync-badge fs-mono">{syncBadgeLabel}</span>
            )}
          </div>

          <div className="fs-toolbar-right">
            {isFolderMode && (
              <button
                type="button"
                className="fs-btn"
                disabled={!canExportMetadata}
                title={
                  hasMetadataDiff ? t("exportMetadataDiffHint") : undefined
                }
                onClick={handleExportMetadata}
              >
                <Download size={14} aria-hidden="true" />
                {t("exportMetadata")}
                {hasMetadataDiff && (
                  <span className="fs-btn-badge-dot" aria-hidden="true" />
                )}
              </button>
            )}

            <button
              type="button"
              className="fs-btn"
              disabled={!activeDoc}
              onClick={handleTryInTypography}
            >
              {t("tryInTypography")}
              <ArrowUpRight size={14} aria-hidden="true" />
            </button>
            <ToolHelpButton toolId="font-studio" />
          </div>
        </div>

        {/* Empty State vs Dual-Column Workbench */}
        {!hasWorkspaceContent ? (
          <div
            className={`fs-empty-dropzone${isDragging ? " is-dragover" : ""}`}
          >
            <div className="fs-empty-icon" aria-hidden="true">
              <Upload size={24} />
            </div>
            <div className="fs-empty-title">{t("dropTitle")}</div>
            <p className="fs-empty-sub">{t("dropSubtitle")}</p>
            <div className="fs-empty-formats">
              <span className="fs-format-badge">.TTF</span>
              <span className="fs-format-badge">.OTF</span>
              <span className="fs-format-badge">.WOFF</span>
              <span className="fs-format-badge">.WOFF2</span>
            </div>
            <div className="fs-empty-actions">
              <button
                type="button"
                className="fs-btn fs-btn--primary"
                onClick={() => {
                  void handleOpenFolderClick();
                }}
              >
                <FolderOpen size={14} aria-hidden="true" />
                {t("dropActionFolder")}
              </button>
              <button
                type="button"
                className="fs-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                <FilePlus2 size={14} aria-hidden="true" />
                {t("dropAction")}
              </button>
            </div>
            <span className="fs-empty-privacy">{t("dropPrivacy")}</span>
          </div>
        ) : (
          <div className="fs-workbench">
            <FontSidebar
              activeTab={sidebarTab}
              onSelectTab={setSidebarTab}
              rootName={rootName}
              tree={tree}
              selectedPath={selectedPath}
              loadingPath={loadingPath}
              loadErrorsByPath={loadErrorsByPath}
              activeLoadError={
                selectedPath ? (loadErrorsByPath[selectedPath] ?? null) : null
              }
              scanProgress={scanProgress}
              onSelectFontNode={(node) => {
                void activateFontByPath(node.relativePath, node.fileRef);
              }}
              onCancelScan={handleCancelScan}
              doc={activeDoc}
              axisValues={activeAxes}
              enabledFeatures={activeFeatures}
              onAxisChange={handleAxisChange}
              onResetAxes={handleResetAxes}
              onToggleFeature={handleToggleFeature}
            />

            <section className="fs-stage-shell" aria-label={t("viewsAria")}>
              {/* Stage Top Bar */}
              <div className="fs-stage-bar">
                <div
                  className="fs-segmented"
                  role="tablist"
                  aria-label={t("viewsAria")}
                >
                  {(
                    [
                      ["tester", t("tabTester")],
                      ["glyphs", t("tabGlyphs")],
                      ["inspector", t("tabInspector")],
                      ["tables", t("tabTables")],
                    ] as const
                  ).map(([viewId, label]) => (
                    <button
                      key={viewId}
                      type="button"
                      role="tab"
                      aria-selected={activeView === viewId}
                      className={`fs-seg-btn${activeView === viewId ? " is-active" : ""}`}
                      onClick={() => setActiveView(viewId)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div
                  className="fs-segmented"
                  role="group"
                  aria-label="Canvas theme"
                >
                  <button
                    type="button"
                    className={`fs-seg-btn${previewTheme === "light" ? " is-active" : ""}`}
                    aria-pressed={previewTheme === "light"}
                    onClick={() => setPreviewTheme("light")}
                  >
                    <Sun size={13} aria-hidden="true" />
                    {t("themeLight")}
                  </button>
                  <button
                    type="button"
                    className={`fs-seg-btn${previewTheme === "dark" ? " is-active" : ""}`}
                    aria-pressed={previewTheme === "dark"}
                    onClick={() => setPreviewTheme("dark")}
                  >
                    <Moon size={13} aria-hidden="true" />
                    {t("themeDark")}
                  </button>
                </div>
              </div>

              {/* Active Stage Content */}
              {!activeDoc ? (
                <div
                  className="fs-stage-body fs-preview-theme"
                  data-preview-theme={previewTheme}
                >
                  {selectedPath && loadErrorsByPath[selectedPath] ? (
                    <div className="fs-error-panel" role="alert">
                      <div className="fs-error-icon" aria-hidden="true">
                        <TriangleAlert size={22} />
                      </div>
                      <div className="fs-notice-title">
                        {t("errorPanelTitle")}
                      </div>
                      <div className="fs-error-filename">{selectedPath}</div>
                      <p className="fs-error-reason">
                        {loadErrorsByPath[selectedPath].reason}
                      </p>
                      <button
                        type="button"
                        className="fs-btn"
                        onClick={() => {
                          void activateFontByPath(selectedPath, undefined, {
                            forceReload: true,
                          });
                        }}
                      >
                        <RotateCcw size={14} aria-hidden="true" />
                        {t("retryLoad")}
                      </button>
                    </div>
                  ) : (
                    <div className="fs-notice-box">
                      <p className="fs-notice-desc">
                        {loadingPath
                          ? t("loadingFontTitle")
                          : t("selectFontFromTree")}
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {activeView === "tester" && (
                    <LiveTesterView
                      doc={activeDoc}
                      previewTheme={previewTheme}
                      fontVariationSettings={fontVariationSettings}
                      fontFeatureSettings={fontFeatureSettings}
                    />
                  )}

                  {activeView === "glyphs" && (
                    <GlyphMapView
                      doc={activeDoc}
                      previewTheme={previewTheme}
                      selectedGlyphIndex={activeGlyphIndex}
                      onSelectGlyph={handleSelectGlyph}
                    />
                  )}

                  {activeView === "inspector" && (
                    <GlyphCanvas
                      doc={activeDoc}
                      glyph={activeGlyphModel}
                      previewTheme={previewTheme}
                    />
                  )}

                  {activeView === "tables" && <TablesView doc={activeDoc} />}
                </>
              )}
            </section>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
