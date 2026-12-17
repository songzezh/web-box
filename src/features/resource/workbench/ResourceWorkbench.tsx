/**
 * @file In-memory, file-driven multi-scene Resource Workbench.
 * Zero persistence (no localStorage / sessionStorage / IndexedDB), beforeunload guard for
 * unexported session edits, Chrome Bookmarks HTML import/export, collapsible 2-level tree,
 * cross-scene deduplicated fuzzy search, and Content-First / Zero Layout Shift UI.
 *
 * 纯内存、文件驱动的多场景资源工作台：零持久化、未导出变更 beforeunload 防误关、
 * Chrome 书签 HTML 双向导入/导出、可折叠二级分类树与跨场景去重模糊检索。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  Download,
  Menu,
  Pencil,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { PRESET_COLLECTIONS } from "../../../data/resources/index.ts";
import type {
  ResourceCollection,
  ResourceLink,
} from "../../../types/resource.ts";
import {
  countCollectionStats,
  normalizeBookmarkUrl,
  parseChromeBookmarksHtml,
  serializeToChromeBookmarksHtml,
} from "../../../utils/chromeBookmarkCodec.ts";
import { ToolHelpButton } from "../../../components/help/ToolHelpButton.tsx";
import {
  deleteResourceFromCollections,
  filterCollectionTree,
  formatBilingualLabel,
  getBadgeColors,
  getSiteBadge,
  searchDeduplicatedLinks,
  upsertResourceInCollections,
  type UpsertResourceInput,
} from "./workbenchDomain.ts";
import { ResourceEditorModal } from "./ResourceEditorModal.tsx";
import "./resource-workbench.css";

const ALL_SCENE_ID = "all";

/** Map legacy external resource category routes to initial scene/query smoothly. */
function initialFromLegacyCategory(legacyCategory?: string): {
  sceneId: string;
  query: string;
} {
  if (!legacyCategory) return { sceneId: "daily-life", query: "" };
  switch (legacyCategory) {
    case "ext-dev":
    case "ext-data":
    case "ext-open-source":
      return { sceneId: "software-engineer", query: "" };
    case "ext-design":
      return { sceneId: "curated", query: "" };
    case "ext-security":
      return { sceneId: ALL_SCENE_ID, query: "security" };
    default:
      return { sceneId: ALL_SCENE_ID, query: "" };
  }
}

export default function ResourceWorkbench({
  legacyCategory,
}: {
  legacyCategory?: string;
}) {
  const { t, i18n } = useTranslation("resources");
  const isZh = i18n.resolvedLanguage === "zh-CN";

  const initial = useMemo(
    () => initialFromLegacyCategory(legacyCategory),
    [legacyCategory],
  );

  // Pure in-memory state — strictly no localStorage / sessionStorage / IndexedDB
  const [collections, setCollections] = useState<ResourceCollection[]>(() =>
    structuredClone(PRESET_COLLECTIONS as ResourceCollection[]),
  );
  const [activeSceneId, setActiveSceneId] = useState<string>(initial.sceneId);
  const [query, setQuery] = useState<string>(initial.query);
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedSubCategoryId, setSelectedSubCategoryId] = useState<string | null>(null);
  const [pinnedOnly, setPinnedOnly] = useState<boolean>(false);
  const [pinnedUrls, setPinnedUrls] = useState<Set<string>>(() => new Set());
  const [expandedCatIds, setExpandedCatIds] = useState<Set<string>>(() => {
    const initialIds = new Set<string>();
    const first = PRESET_COLLECTIONS[0]?.categories[0];
    if (first) initialIds.add(first.id);
    return initialIds;
  });
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [exportMenuOpen, setExportMenuOpen] = useState<boolean>(false);
  const [dragActive, setDragActive] = useState<boolean>(false);
  const [editorState, setEditorState] = useState<
    | { open: false }
    | {
        open: true;
        editing?: {
          collectionId: string;
          categoryId: string;
          subCategoryId: string;
          link: ResourceLink;
        };
      }
  >({ open: false });
  const [toastMessage, setToastMessage] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimerRef = useRef<number | undefined>(undefined);
  const preSearchExpandedRef = useRef<Set<string> | null>(null);
  const exportMenuRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== undefined) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage("");
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== undefined) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  // beforeunload guard: warn only when unexported session edits or imports exist
  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnsavedChanges]);

  // Close export dropdown on outside click
  useEffect(() => {
    if (!exportMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (
        exportMenuRef.current &&
        !exportMenuRef.current.contains(e.target as Node)
      ) {
        setExportMenuOpen(false);
      }
    };
    window.addEventListener("mousedown", onPointerDown);
    return () => window.removeEventListener("mousedown", onPointerDown);
  }, [exportMenuOpen]);

  // Scope collections according to active scene tab
  const scopedCollections = useMemo(() => {
    if (activeSceneId === ALL_SCENE_ID) return collections;
    return collections.filter((c) => c.id === activeSceneId);
  }, [collections, activeSceneId]);

  const isSearching = query.trim().length > 0;

  // Sidebar tree reflects search + pinned filter so empty categories hide while searching
  const sidebarCollections = useMemo(
    () =>
      filterCollectionTree(scopedCollections, {
        query,
        pinnedOnly,
        pinnedUrls,
      }),
    [scopedCollections, query, pinnedOnly, pinnedUrls],
  );

  // Preserve collapse state before search and restore once search clears
  const handleQueryChange = (nextQuery: string) => {
    const wasSearching = query.trim().length > 0;
    const willSearch = nextQuery.trim().length > 0;

    if (!wasSearching && willSearch) {
      preSearchExpandedRef.current = new Set(expandedCatIds);
    } else if (wasSearching && !willSearch && preSearchExpandedRef.current) {
      setExpandedCatIds(preSearchExpandedRef.current);
      preSearchExpandedRef.current = null;
    }

    setQuery(nextQuery);
  };

  // Deduplicated flat view when searching in "All" scene or viewing "Pinned"
  const useDeduplicatedGrid =
    (activeSceneId === ALL_SCENE_ID && isSearching) || pinnedOnly;

  const deduplicatedItems = useMemo(() => {
    if (!useDeduplicatedGrid) return [];
    const targetCols =
      selectedCategoryId || selectedSubCategoryId
        ? filterCollectionTree(scopedCollections, {
            query: "",
            selectedCategoryId,
            selectedSubCategoryId,
          })
        : scopedCollections;
    return searchDeduplicatedLinks(targetCols, query, pinnedOnly, pinnedUrls);
  }, [
    useDeduplicatedGrid,
    scopedCollections,
    selectedCategoryId,
    selectedSubCategoryId,
    query,
    pinnedOnly,
    pinnedUrls,
  ]);

  const visibleTreeCollections = useMemo(() => {
    if (useDeduplicatedGrid) return [];
    return filterCollectionTree(scopedCollections, {
      query,
      selectedCategoryId,
      selectedSubCategoryId,
      pinnedOnly,
      pinnedUrls,
    });
  }, [
    useDeduplicatedGrid,
    scopedCollections,
    query,
    selectedCategoryId,
    selectedSubCategoryId,
    pinnedOnly,
    pinnedUrls,
  ]);

  const totalPinnedCount = useMemo(
    () => searchDeduplicatedLinks(collections, "", true, pinnedUrls).length,
    [collections, pinnedUrls],
  );

  const switchScene = (sceneId: string) => {
    setActiveSceneId(sceneId);
    setSelectedCategoryId(null);
    setSelectedSubCategoryId(null);
    setPinnedOnly(false);
    setMobileNavOpen(false);
    const target = collections.find((c) => c.id === sceneId);
    if (target?.categories[0]) {
      setExpandedCatIds(new Set([target.categories[0].id]));
    }
  };

  const toggleCategoryExpand = (catId: string) => {
    setExpandedCatIds((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const allSidebarCategoryIds = useMemo(
    () =>
      sidebarCollections.flatMap((col) => col.categories.map((cat) => cat.id)),
    [sidebarCollections],
  );

  const allExpanded =
    allSidebarCategoryIds.length > 0 &&
    allSidebarCategoryIds.every((id) => expandedCatIds.has(id));

  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedCatIds(new Set());
    } else {
      setExpandedCatIds(new Set(allSidebarCategoryIds));
    }
  };

  const handleTogglePin = (url: string) => {
    const norm = normalizeBookmarkUrl(url);
    setPinnedUrls((prev) => {
      const next = new Set(prev);
      if (next.has(norm)) {
        next.delete(norm);
        showToast(t("wb.unpinned"));
      } else {
        next.add(norm);
        showToast(t("wb.pinned"));
      }
      return next;
    });
  };

  const handleCopyUrl = (url: string) => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard
        .writeText(url)
        .then(() => showToast(t("wb.copiedUrl")))
        .catch(() => showToast(t("wb.copyFailed")));
    } else {
      showToast(t("wb.copyFailed"));
    }
  };

  const handleImportFile = async (file: File) => {
    try {
      const text = await file.text();
      const baseName = file.name.replace(/\.(html?|HTML?)$/, "") || "Imported";
      const parsed = parseChromeBookmarksHtml(text, {
        fallbackCollectionName: baseName,
      });
      if (parsed.length === 0) {
        showToast(t("wb.importEmpty"));
        return;
      }

      // Guarantee unique collection IDs when importing multiple files
      const existingIds = new Set(collections.map((c) => c.id));
      const uniqueImported = parsed.map((col, idx) => {
        let id = col.id;
        let suffix = 2;
        while (existingIds.has(id)) {
          id = `${col.id}-${suffix++}`;
        }
        existingIds.add(id);
        return {
          ...col,
          id,
          name:
            col.name ||
            (parsed.length === 1 ? baseName : `${baseName} (${idx + 1})`),
          isPreset: false,
        };
      });

      const stats = countCollectionStats(uniqueImported);
      setCollections((prev) => [...prev, ...uniqueImported]);
      setActiveSceneId(uniqueImported[0].id);
      setSelectedCategoryId(null);
      setSelectedSubCategoryId(null);
      setPinnedOnly(false);
      if (uniqueImported[0].categories[0]) {
        setExpandedCatIds(new Set([uniqueImported[0].categories[0].id]));
      }
      setHasUnsavedChanges(true);
      showToast(
        t("wb.importSuccess", {
          categories: stats.categories,
          links: stats.links,
        }),
      );
    } catch {
      showToast(t("wb.importError"));
    }
  };

  const handleRemoveImportedCollection = (colId: string) => {
    setCollections((prev) => prev.filter((c) => c.id !== colId));
    if (activeSceneId === colId) {
      setActiveSceneId(ALL_SCENE_ID);
      setSelectedCategoryId(null);
      setSelectedSubCategoryId(null);
    }
    setHasUnsavedChanges(true);
    showToast(t("wb.collectionRemoved"));
  };

  const handleExportHtml = (scope: "current" | "all") => {
    const target = scope === "all" ? collections : scopedCollections;
    const title =
      scope === "all"
        ? "Web Box Bookmarks"
        : target[0]?.name ?? "Web Box Bookmarks";
    const html = serializeToChromeBookmarksHtml(target, title);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = blobUrl;
    const filenameSlug =
      scope === "all"
        ? "web-box-all-bookmarks"
        : (target[0]?.id ?? "bookmarks");
    anchor.download = `${filenameSlug}.html`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(blobUrl);

    setExportMenuOpen(false);
    setHasUnsavedChanges(false);
    const stats = countCollectionStats(target);
    showToast(t("wb.exportSuccess", { links: stats.links }));
  };

  const handleSaveResource = (input: UpsertResourceInput): string | null => {
    const result = upsertResourceInCollections(collections, input);
    if (result.error) return result.error;
    setCollections(result.collections);
    setHasUnsavedChanges(true);
    showToast(input.linkId ? t("wb.resourceUpdated") : t("wb.resourceAdded"));
    return null;
  };

  const handleDeleteResource = (linkId: string) => {
    setCollections((prev) => deleteResourceFromCollections(prev, linkId));
    setHasUnsavedChanges(true);
    showToast(t("wb.resourceDeleted"));
  };

  const renderCard = (
    link: ResourceLink,
    ctx: {
      collectionId: string;
      categoryId: string;
      subCategoryId: string;
    },
    pathBadges?: { key: string; label: string }[],
  ) => {
    const badge = getSiteBadge(link.title, link.url);
    const colors = getBadgeColors(badge.colorIndex);
    const norm = normalizeBookmarkUrl(link.url);
    const isPinned = pinnedUrls.has(norm);

    return (
      <article key={`${ctx.subCategoryId}-${link.id}`} className="rw-card">
        <div className="rw-card-top">
          <a
            className="rw-card-link"
            href={link.url}
            target="_blank"
            rel="noopener noreferrer"
            title={link.url}
          >
            <span
              className="rw-card-badge"
              aria-hidden="true"
              style={
                {
                  "--rw-badge-bg": colors.bg,
                  "--rw-badge-fg": colors.fg,
                  "--rw-badge-dark-bg": colors.darkBg,
                  "--rw-badge-dark-fg": colors.darkFg,
                } as React.CSSProperties
              }
            >
              {badge.letter}
            </span>
            <span className="rw-card-meta">
              <span className="rw-card-title">{link.title}</span>
              <span className="rw-card-domain">{badge.domain}</span>
            </span>
          </a>

          <div
            className={`rw-card-actions${isPinned ? " rw-has-pinned" : ""}`}
          >
            <button
              type="button"
              className="rw-card-icon-btn"
              aria-label={t("wb.copyUrl")}
              title={t("wb.copyUrl")}
              onClick={() => handleCopyUrl(link.url)}
            >
              <Copy size={13} />
            </button>
            <button
              type="button"
              className={`rw-card-icon-btn${isPinned ? " rw-pinned" : ""}`}
              aria-label={isPinned ? t("wb.unpin") : t("wb.pin")}
              aria-pressed={isPinned}
              title={isPinned ? t("wb.unpin") : t("wb.pin")}
              onClick={() => handleTogglePin(link.url)}
            >
              <Star size={13} fill={isPinned ? "currentColor" : "none"} />
            </button>
            <button
              type="button"
              className="rw-card-icon-btn"
              aria-label={t("wb.edit")}
              title={t("wb.edit")}
              onClick={() =>
                setEditorState({
                  open: true,
                  editing: { ...ctx, link },
                })
              }
            >
              <Pencil size={13} />
            </button>
            <button
              type="button"
              className="rw-card-icon-btn rw-danger"
              aria-label={t("wb.delete")}
              title={t("wb.delete")}
              onClick={() => handleDeleteResource(link.id)}
            >
              <Trash2 size={13} />
            </button>
          </div>
        </div>

        {link.description && <p className="rw-card-desc">{link.description}</p>}

        {pathBadges && pathBadges.length > 0 && (
          <div className="rw-path-badges">
            {pathBadges.map((b) => (
              <span key={b.key} className="rw-path-badge" title={b.label}>
                {b.label}
              </span>
            ))}
          </div>
        )}
      </article>
    );
  };

  return (
    <div
      className={`rw-shell${dragActive ? " rw-drag-active" : ""}`}
      onDragOver={(e) => {
        e.preventDefault();
        if (!dragActive) setDragActive(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setDragActive(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragActive(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void handleImportFile(file);
      }}
    >
      {/* Accessible sr-only h1 per DESIGN.md Content-First rule */}
      <h1 className="sr-only">{t("lib.title")}</h1>

      {/* Compact single-row top toolbar */}
      <div className="rw-toolbar" role="toolbar" aria-label={t("lib.toolbar")}>
        <button
          type="button"
          className="rw-mobile-nav-btn"
          aria-label={t("wb.toggleCategories")}
          aria-expanded={mobileNavOpen}
          onClick={() => setMobileNavOpen((open) => !open)}
        >
          <Menu size={16} />
        </button>

        {/* Scene Tabs */}
        <div
          className="rw-scene-tabs"
          role="tablist"
          aria-label={t("wb.scenes")}
        >
          <div className="rw-scene-tab-wrap">
            <button
              type="button"
              role="tab"
              className="rw-scene-tab"
              aria-selected={activeSceneId === ALL_SCENE_ID}
              onClick={() => switchScene(ALL_SCENE_ID)}
            >
              <span>{t("wb.allScenes")}</span>
              <span className="rw-scene-tab-count">
                {countCollectionStats(collections).links}
              </span>
            </button>
          </div>

          {collections.map((col) => {
            const count = countCollectionStats([col]).links;
            const label = col.isPreset
              ? formatBilingualLabel(col.name, isZh)
              : col.name;
            return (
              <div key={col.id} className="rw-scene-tab-wrap">
                <button
                  type="button"
                  role="tab"
                  className="rw-scene-tab"
                  aria-selected={activeSceneId === col.id}
                  onClick={() => switchScene(col.id)}
                >
                  <span>{label}</span>
                  <span className="rw-scene-tab-count">{count}</span>
                </button>
                {!col.isPreset && (
                  <button
                    type="button"
                    className="rw-scene-remove-btn"
                    aria-label={t("wb.removeCollection", { name: col.name })}
                    title={t("wb.removeCollection", { name: col.name })}
                    onClick={() => handleRemoveImportedCollection(col.id)}
                  >
                    <X size={12} />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Global fuzzy search */}
        <div className="rw-search-box">
          <Search size={14} className="rw-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="rw-search-input"
            value={query}
            onChange={(e) => handleQueryChange(e.target.value)}
            placeholder={t("wb.searchPlaceholder")}
            aria-label={t("wb.searchPlaceholder")}
          />
          {query && (
            <button
              type="button"
              className="rw-search-clear"
              aria-label={t("lib.clearSearch")}
              onClick={() => handleQueryChange("")}
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Right Actions */}
        <div className="rw-toolbar-actions">
          <input
            ref={fileInputRef}
            type="file"
            accept=".html,.htm,text/html"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleImportFile(file);
              e.target.value = "";
            }}
          />
          <button
            type="button"
            className="rw-btn"
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload size={14} aria-hidden="true" />
            <span>{t("wb.importBookmarks")}</span>
          </button>

          <div className="rw-export-wrap" ref={exportMenuRef}>
            <button
              type="button"
              className="rw-btn"
              aria-haspopup="menu"
              aria-expanded={exportMenuOpen}
              onClick={() => setExportMenuOpen((open) => !open)}
            >
              <Download size={14} aria-hidden="true" />
              <span>{t("wb.exportBookmarks")}</span>
            </button>
            {exportMenuOpen && (
              <div className="rw-export-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportHtml("current")}
                >
                  <Download size={14} aria-hidden="true" />
                  <span>{t("wb.exportCurrent")}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => handleExportHtml("all")}
                >
                  <Download size={14} aria-hidden="true" />
                  <span>{t("wb.exportAll")}</span>
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            className="rw-btn rw-btn-primary"
            onClick={() => setEditorState({ open: true })}
          >
            <Plus size={14} aria-hidden="true" />
            <span>{t("wb.addResource")}</span>
          </button>

          <ToolHelpButton toolId="resources" />
        </div>
      </div>

      {/* Main Two-Column Body */}
      <div className="rw-body">
        {/* Left Collapsible Category Tree Sidebar */}
        <aside
          className={`rw-sidebar${mobileNavOpen ? " rw-mobile-open" : ""}`}
          aria-label={t("wb.categoryTree")}
        >
          <div className="rw-sidebar-header">
            <button
              type="button"
              className="rw-pinned-btn"
              aria-pressed={pinnedOnly}
              onClick={() => {
                setPinnedOnly((prev) => !prev);
                setMobileNavOpen(false);
              }}
            >
              <Star
                size={13}
                fill={pinnedOnly ? "currentColor" : "none"}
                aria-hidden="true"
              />
              <span className="rw-tree-label">{t("wb.pinnedFilter")}</span>
              <span className="rw-tree-count">{totalPinnedCount}</span>
            </button>

            <button
              type="button"
              className="rw-sidebar-icon-btn"
              aria-label={allExpanded ? t("wb.collapseAll") : t("wb.expandAll")}
              title={allExpanded ? t("wb.collapseAll") : t("wb.expandAll")}
              onClick={toggleExpandAll}
            >
              {allExpanded ? (
                <ChevronsDownUp size={15} />
              ) : (
                <ChevronsUpDown size={15} />
              )}
            </button>

            {mobileNavOpen && (
              <button
                type="button"
                className="rw-sidebar-icon-btn"
                aria-label={t("lib.close")}
                onClick={() => setMobileNavOpen(false)}
              >
                <X size={15} />
              </button>
            )}
          </div>

          <nav className="rw-tree-scroll" aria-label={t("wb.categoryTree")}>
            {sidebarCollections.map((col) => (
              <div key={col.id}>
                {activeSceneId === ALL_SCENE_ID && (
                  <div className="rw-tree-collection-label">
                    {col.isPreset
                      ? formatBilingualLabel(col.name, isZh)
                      : col.name}
                  </div>
                )}

                {col.categories.map((cat) => {
                  const catLinkCount = cat.subCategories.reduce(
                    (sum, s) => sum + s.links.length,
                    0,
                  );
                  const expanded = isSearching || expandedCatIds.has(cat.id);
                  const isCatSelected =
                    selectedCategoryId === cat.id && !selectedSubCategoryId;

                  return (
                    <div key={cat.id}>
                      <div className="rw-tree-cat-row">
                        <button
                          type="button"
                          className="rw-tree-toggle"
                          aria-expanded={expanded}
                          aria-label={cat.name}
                          onClick={() => toggleCategoryExpand(cat.id)}
                        >
                          {expanded ? (
                            <ChevronDown size={13} />
                          ) : (
                            <ChevronRight size={13} />
                          )}
                        </button>
                        <button
                          type="button"
                          className="rw-tree-cat-btn"
                          aria-current={isCatSelected ? "true" : undefined}
                          title={cat.name}
                          onClick={() => {
                            if (isCatSelected) {
                              setSelectedCategoryId(null);
                              setSelectedSubCategoryId(null);
                            } else {
                              setSelectedCategoryId(cat.id);
                              setSelectedSubCategoryId(null);
                              setExpandedCatIds((prev) => new Set(prev).add(cat.id));
                            }
                            setMobileNavOpen(false);
                          }}
                        >
                          <span className="rw-tree-label">{cat.name}</span>
                          <span className="rw-tree-count">{catLinkCount}</span>
                        </button>
                      </div>

                      {expanded && cat.subCategories.length > 0 && (
                        <div className="rw-tree-sub-list">
                          {cat.subCategories.map((sub) => {
                            const isSubSelected = selectedSubCategoryId === sub.id;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                className="rw-tree-sub-btn"
                                aria-current={isSubSelected ? "true" : undefined}
                                title={sub.name}
                                onClick={() => {
                                  if (isSubSelected) {
                                    setSelectedSubCategoryId(null);
                                  } else {
                                    setSelectedCategoryId(cat.id);
                                    setSelectedSubCategoryId(sub.id);
                                  }
                                  setMobileNavOpen(false);
                                }}
                              >
                                <span className="rw-tree-label">{sub.name}</span>
                                <span className="rw-tree-count">
                                  {sub.links.length}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ))}
          </nav>
        </aside>

        {/* Right Main Card Area */}
        <section className="rw-main" aria-label={t("lib.title")}>
          {(selectedCategoryId || selectedSubCategoryId || pinnedOnly) && (
            <div className="rw-active-filter-bar">
              <span>
                {pinnedOnly
                  ? t("wb.pinnedFilterActive", { count: deduplicatedItems.length })
                  : t("wb.filteredView")}
              </span>
              <button
                type="button"
                className="rw-active-filter-clear"
                onClick={() => {
                  setSelectedCategoryId(null);
                  setSelectedSubCategoryId(null);
                  setPinnedOnly(false);
                }}
              >
                {t("lib.resetFilters")}
              </button>
            </div>
          )}

          {useDeduplicatedGrid ? (
            deduplicatedItems.length === 0 ? (
              <div className="rw-empty">
                <strong>
                  {pinnedOnly ? t("wb.noPinnedTitle") : t("lib.noMatchingResources")}
                </strong>
                <span>
                  {pinnedOnly ? t("wb.noPinnedHint") : t("lib.noMatchingHint")}
                </span>
              </div>
            ) : (
              <div className="rw-card-grid">
                {deduplicatedItems.map((item) =>
                  renderCard(
                    item.link,
                    {
                      collectionId: item.collectionId,
                      categoryId: item.categoryId,
                      subCategoryId: item.subCategoryId,
                    },
                    item.paths.map((p) => ({
                      key: `${p.collectionId}-${p.categoryId}-${p.subCategoryId}`,
                      label: `${formatBilingualLabel(p.collectionName, isZh)} · ${p.subCategoryName}`,
                    })),
                  ),
                )}
              </div>
            )
          ) : visibleTreeCollections.length === 0 ? (
            <div className="rw-empty">
              <strong>{t("lib.noMatchingResources")}</strong>
              <span>{t("lib.noMatchingHint")}</span>
            </div>
          ) : (
            visibleTreeCollections.map((col) => (
              <div key={col.id} className="rw-collection-section">
                {activeSceneId === ALL_SCENE_ID && (
                  <div className="rw-collection-banner">{col.name}</div>
                )}

                {col.categories.map((cat) => (
                  <div
                    key={cat.id}
                    id={`rw-cat-${cat.id}`}
                    className="rw-category-block"
                  >
                    <h2 className="rw-category-heading">{cat.name}</h2>

                    {cat.subCategories.map((sub) => (
                      <div
                        key={sub.id}
                        id={`rw-sub-${sub.id}`}
                        className="rw-sub-block"
                      >
                        <h3 className="rw-sub-heading">
                          <span>{sub.name}</span>
                          <span className="rw-tree-count">
                            ({sub.links.length})
                          </span>
                        </h3>
                        <div className="rw-card-grid">
                          {sub.links.map((link) =>
                            renderCard(link, {
                              collectionId: col.id,
                              categoryId: cat.id,
                              subCategoryId: sub.id,
                            }),
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            ))
          )}
        </section>
      </div>

      {/* Fixed-Dimension Add/Edit Resource Modal */}
      {editorState.open && (
        <ResourceEditorModal
          collections={collections}
          initialCollectionId={
            activeSceneId === ALL_SCENE_ID
              ? collections[0]?.id ?? ""
              : activeSceneId
          }
          editing={editorState.editing}
          isZh={isZh}
          onSave={handleSaveResource}
          onClose={() => setEditorState({ open: false })}
        />
      )}

      {/* Lightweight Toast */}
      {toastMessage && (
        <div className="rw-toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
