/**
 * @file Pure in-memory, Usage-Scope-driven Resource Navigation Workbench.
 * Strictly organized by Usage Scope (Daily Life / Software Engineer / Photographer)
 * with collapsible 00–11 category tree, cross-scope deduplicated search,
 * Chrome Bookmarks HTML parser/merger modal (for manual repo integration), and
 * lightweight Chrome HTML export. Zero localStorage / sessionStorage / IndexedDB usage,
 * zero third-party favicon requests.
 *
 * 严格按「使用范围（Usage Scope）」组织的纯内存双栏资源导航工作台：
 * 内置三大使用范围、可折叠 00～11 二级分类目录、跨范围去重检索与 Chrome 书签解析合并面板。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Ban,
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  Download,
  FolderMinus,
  Globe,
  Loader2,
  LogOut,
  Menu,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Undo2,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { RESOURCE_SCOPES } from "../../../data/resources/index.ts";
import type { ResourceLink } from "../../../types/resource.ts";
import {
  countCategoryLinks,
  countScopeStats,
  countSubCategoryLinks,
  serializeScopesToChromeHtml,
} from "../../../utils/resourceBookmarkImporter.ts";
import { ToolHelpButton } from "../../../components/help/ToolHelpButton.tsx";
import {
  collectFacetOptions,
  filterScopeCategories,
  formatBilingualLabel,
  getBadgeColors,
  getSiteBadge,
  searchDeduplicatedScopes,
} from "./workbenchDomain.ts";
import { AddResourceModal } from "./AddResourceModal.tsx";
import { BookmarkImportModal } from "./BookmarkImportModal.tsx";
import {
  countEmptyCategoriesInScope,
  isCategoryEmpty,
  isSubCategoryEmpty,
  type AddResourceTarget,
  type LinkDeleteTarget,
} from "./resourceMaintenanceDomain.ts";
import { useResourceMaintenance } from "./useResourceMaintenance.ts";
import "./resource-workbench.css";

/** Map legacy external resource category routes smoothly onto the corresponding usage scope. */
function initialFromLegacyCategory(legacyCategory?: string): {
  scopeId: string;
  query: string;
  crossScope: boolean;
} {
  if (!legacyCategory) {
    return {
      scopeId: RESOURCE_SCOPES[0]?.id ?? "daily-life",
      query: "",
      crossScope: false,
    };
  }
  switch (legacyCategory) {
    case "ext-dev":
    case "ext-data":
    case "ext-design":
    case "ext-open-source":
      return { scopeId: "software-engineering", query: "", crossScope: false };
    case "ext-security":
      return { scopeId: "daily-life", query: "security", crossScope: true };
    default:
      return { scopeId: "daily-life", query: "", crossScope: false };
  }
}

export default function ResourceWorkbench({
  legacyCategory,
}: {
  legacyCategory?: string;
}) {
  const { t, i18n } = useTranslation("resources");
  const isZh = i18n.resolvedLanguage === "zh-CN";
  const [searchParams, setSearchParams] = useSearchParams();

  const initial = useMemo(
    () => initialFromLegacyCategory(legacyCategory),
    [legacyCategory],
  );

  const maintenance = useResourceMaintenance(RESOURCE_SCOPES);
  const activeScopes = maintenance.scopes;

  const rawUrlScopeParam = searchParams.get("scope");
  const urlScopeParam =
    rawUrlScopeParam === "software-engineer"
      ? "software-engineering"
      : rawUrlScopeParam;
  const validUrlScopeId =
    urlScopeParam && activeScopes.some((s) => s.id === urlScopeParam)
      ? urlScopeParam
      : null;

  // Strictly pure in-memory UI state — zero localStorage / sessionStorage / IndexedDB
  const [scopeSelection, setScopeSelection] = useState<{
    scopeId: string;
    urlScope: string | null;
  }>(() => ({
    scopeId: validUrlScopeId ?? initial.scopeId,
    urlScope: validUrlScopeId,
  }));
  const activeScopeId =
    scopeSelection.urlScope === validUrlScopeId
      ? scopeSelection.scopeId
      : (validUrlScopeId ?? initial.scopeId);
  const [query, setQuery] = useState<string>(initial.query);
  const [crossScopeSearch, setCrossScopeSearch] = useState<boolean>(
    initial.crossScope,
  );
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(
    null,
  );
  const [selectedSubCategoryId, setSelectedSubCategoryId] = useState<
    string | null
  >(null);
  const [selectedTertiaryCategoryId, setSelectedTertiaryCategoryId] = useState<
    string | null
  >(null);
  const [selectedTechStack, setSelectedTechStack] = useState<string>("");
  const [selectedToolType, setSelectedToolType] = useState<string>("");
  const [expandedCatIds, setExpandedCatIds] = useState<Set<string>>(() => {
    const first = RESOURCE_SCOPES.find(
      (s) => s.id === (validUrlScopeId ?? initial.scopeId),
    )?.categories[0];
    return first ? new Set([first.id]) : new Set();
  });
  const [expandedSubIds, setExpandedSubIds] = useState<Set<string>>(
    () => new Set(),
  );
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [addModalTarget, setAddModalTarget] = useState<
    (Partial<AddResourceTarget> & { scopeId: string }) | null
  >(null);
  const [toastState, setToastState] = useState<{
    message: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const toastTimerRef = useRef<number | undefined>(undefined);
  const shellRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const treeScrollRef = useRef<HTMLElement>(null);
  const preSearchExpandedRef = useRef<{
    cats: Set<string>;
    subs: Set<string>;
  } | null>(null);

  const resetViewportScroll = useCallback(() => {
    if (typeof window !== "undefined") {
      window.scrollTo(0, 0);
    }
  }, []);

  // Ensure initial entry and header-nav scope switches start cleanly at the top
  useEffect(() => {
    resetViewportScroll();
  }, [legacyCategory, validUrlScopeId, resetViewportScroll]);

  // Keep sticky sidebar & anchor offsets synced with actual toolbar height (handles wrapping)
  useEffect(() => {
    const shell = shellRef.current;
    const toolbar = toolbarRef.current;
    if (!shell || !toolbar) return;

    const syncHeight = () => {
      const height = toolbar.offsetHeight;
      if (height > 0) {
        shell.style.setProperty("--rw-toolbar-height", `${height}px`);
      }
    };

    syncHeight();
    if (typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(syncHeight);
    observer.observe(toolbar);
    return () => observer.disconnect();
  }, []);

  const showToast = useCallback(
    (
      msg: string,
      options?: { actionLabel?: string; onAction?: () => void; durationMs?: number },
    ) => {
      setToastState({
        message: msg,
        actionLabel: options?.actionLabel,
        onAction: options?.onAction,
      });
      if (toastTimerRef.current !== undefined) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setToastState(null);
      }, options?.durationMs ?? (options?.actionLabel ? 4500 : 2800));
    },
    [],
  );

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== undefined) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = undefined;
    }
    setToastState(null);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== undefined) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const activeScope = useMemo(
    () =>
      activeScopes.find((s) => s.id === activeScopeId) ?? activeScopes[0],
    [activeScopes, activeScopeId],
  );

  const emptyCategoryCount = useMemo(() => {
    if (!maintenance.isMaintenanceMode) return 0;
    return countEmptyCategoriesInScope(activeScope);
  }, [maintenance.isMaintenanceMode, activeScope]);

  const isSearching = query.trim().length > 0;
  const showCrossScopeGrid = crossScopeSearch && isSearching;

  // Sidebar tree always reflects the active usage scope and hides empty groups while searching
  const sidebarCategories = useMemo(
    () =>
      filterScopeCategories(activeScope, {
        query: crossScopeSearch ? "" : query,
      }),
    [activeScope, crossScopeSearch, query],
  );

  // Scope-level facet options (only shown when current scope/category carries techStack/toolType metadata)
  const effectiveSelectedCategoryId =
    selectedCategoryId &&
    activeScope.categories.some((c) => c.id === selectedCategoryId)
      ? selectedCategoryId
      : null;
  const effectiveSelectedSubCategoryId = effectiveSelectedCategoryId
    ? selectedSubCategoryId
    : null;
  const effectiveSelectedTertiaryCategoryId = effectiveSelectedCategoryId
    ? selectedTertiaryCategoryId
    : null;

  const facetSourceCategories = useMemo(
    () =>
      filterScopeCategories(activeScope, {
        query: "",
        selectedCategoryId: effectiveSelectedCategoryId,
        selectedSubCategoryId: effectiveSelectedSubCategoryId,
        selectedTertiaryCategoryId: effectiveSelectedTertiaryCategoryId,
      }),
    [
      activeScope,
      effectiveSelectedCategoryId,
      effectiveSelectedSubCategoryId,
      effectiveSelectedTertiaryCategoryId,
    ],
  );

  const facetOptions = useMemo(
    () => collectFacetOptions(facetSourceCategories),
    [facetSourceCategories],
  );

  // Main pane categories for single-scope browsing
  const visibleCategories = useMemo(() => {
    if (showCrossScopeGrid) return [];
    return filterScopeCategories(activeScope, {
      query,
      selectedCategoryId: effectiveSelectedCategoryId,
      selectedSubCategoryId: effectiveSelectedSubCategoryId,
      selectedTertiaryCategoryId: effectiveSelectedTertiaryCategoryId,
      selectedTechStack,
      selectedToolType,
    });
  }, [
    showCrossScopeGrid,
    activeScope,
    query,
    effectiveSelectedCategoryId,
    effectiveSelectedSubCategoryId,
    effectiveSelectedTertiaryCategoryId,
    selectedTechStack,
    selectedToolType,
  ]);

  // Cross-scope deduplicated search results with multi-scope provenance path badges
  const crossScopeResults = useMemo(() => {
    if (!showCrossScopeGrid) return [];
    return searchDeduplicatedScopes(activeScopes, query);
  }, [showCrossScopeGrid, activeScopes, query]);

  const handleQueryChange = (nextQuery: string) => {
    const wasSearching = query.trim().length > 0;
    const willSearch = nextQuery.trim().length > 0;

    if (!wasSearching && willSearch) {
      preSearchExpandedRef.current = {
        cats: new Set(expandedCatIds),
        subs: new Set(expandedSubIds),
      };
    } else if (wasSearching && !willSearch && preSearchExpandedRef.current) {
      setExpandedCatIds(preSearchExpandedRef.current.cats);
      setExpandedSubIds(preSearchExpandedRef.current.subs);
      preSearchExpandedRef.current = null;
    }

    setQuery(nextQuery);
  };

  const handleSwitchScope = (scopeId: string) => {
    setScopeSelection({
      scopeId,
      urlScope: legacyCategory ? validUrlScopeId : scopeId,
    });
    if (!legacyCategory) {
      setSearchParams({ scope: scopeId }, { replace: true });
    }
    setSelectedCategoryId(null);
    setSelectedSubCategoryId(null);
    setSelectedTertiaryCategoryId(null);
    setSelectedTechStack("");
    setSelectedToolType("");
    setMobileNavOpen(false);
    const nextScope = activeScopes.find((s) => s.id === scopeId);
    if (nextScope?.categories[0]) {
      setExpandedCatIds(new Set([nextScope.categories[0].id]));
    }
    setExpandedSubIds(new Set());
    if (treeScrollRef.current) {
      treeScrollRef.current.scrollTop = 0;
    }
    resetViewportScroll();
  };

  const toggleCategoryExpand = (catId: string) => {
    setExpandedCatIds((prev) => {
      const next = new Set(prev);
      if (next.has(catId)) next.delete(catId);
      else next.add(catId);
      return next;
    });
  };

  const toggleSubExpand = (subId: string) => {
    setExpandedSubIds((prev) => {
      const next = new Set(prev);
      if (next.has(subId)) next.delete(subId);
      else next.add(subId);
      return next;
    });
  };

  const allSidebarCategoryIds = useMemo(
    () => sidebarCategories.map((c) => c.id),
    [sidebarCategories],
  );

  const allExpandableSubIds = useMemo(
    () =>
      sidebarCategories.flatMap((c) =>
        c.subCategories
          .filter((s) => s.subCategories && s.subCategories.length > 0)
          .map((s) => s.id),
      ),
    [sidebarCategories],
  );

  const allExpanded =
    allSidebarCategoryIds.length > 0 &&
    allSidebarCategoryIds.every((id) => expandedCatIds.has(id)) &&
    allExpandableSubIds.every((id) => expandedSubIds.has(id));

  const toggleExpandAll = () => {
    if (allExpanded) {
      setExpandedCatIds(new Set());
      setExpandedSubIds(new Set());
    } else {
      setExpandedCatIds(new Set(allSidebarCategoryIds));
      setExpandedSubIds(new Set(allExpandableSubIds));
    }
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

  const handleExportChromeHtml = () => {
    const html = serializeScopesToChromeHtml([activeScope], activeScope.name);
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const blobUrl = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = blobUrl;
    anchor.download = `${activeScope.id}-bookmarks.html`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(blobUrl);

    const stats = countScopeStats([activeScope]);
    showToast(t("wb.exportSuccess", { links: stats.links }));
  };

  const handleUndo = useCallback(() => {
    const entry = maintenance.undo();
    if (entry) {
      showToast(t("wb.maintainUndone"));
    }
  }, [maintenance, showToast, t]);

  const handleRevertAll = useCallback(() => {
    maintenance.revertAll();
    showToast(t("wb.maintainRevertedAll"));
  }, [maintenance, showToast, t]);

  const handleAddedSuccess = useCallback(
    (addedLink: ResourceLink) => {
      showToast(t("wb.maintainAddedItem", { title: addedLink.title }), {
        actionLabel: t("wb.maintainUndo"),
        onAction: () => {
          const undone = maintenance.undo();
          if (undone) {
            showToast(t("wb.maintainUndone"));
          }
        },
      });
    },
    [maintenance, showToast, t],
  );

  const handleDeleteLink = useCallback(
    (target: LinkDeleteTarget, title: string) => {
      const res = maintenance.deleteLinks([target], title);
      if (res.removedCount > 0) {
        showToast(t("wb.maintainRemovedItem", { title }), {
          actionLabel: t("wb.maintainUndo"),
          onAction: () => {
            const undone = maintenance.undo();
            if (undone) {
              showToast(t("wb.maintainUndone"));
            }
          },
        });
      }
    },
    [maintenance, showToast, t],
  );

  const handleToggleLinkStatus = useCallback(
    (target: LinkDeleteTarget, link: ResourceLink) => {
      const nextStatus =
        link.status === "deprecated" ? "active" : "deprecated";
      const res = maintenance.setLinkStatus(target, nextStatus, link.title);
      if (res.changed) {
        showToast(
          t(
            nextStatus === "deprecated"
              ? "wb.maintainDeprecatedItem"
              : "wb.maintainRestoredItem",
            { title: link.title },
          ),
          {
            actionLabel: t("wb.maintainUndo"),
            onAction: () => {
              const undone = maintenance.undo();
              if (undone) {
                showToast(t("wb.maintainUndone"));
              }
            },
          },
        );
      }
    },
    [maintenance, showToast, t],
  );

  const handleRemoveEmptyCategory = useCallback(
    (target: {
      scopeId: string;
      categoryId: string;
      subCategoryId?: string;
      tertiaryCategoryId?: string;
    }) => {
      const res = maintenance.removeEmptyCategory(target);
      if (res.changed) {
        if (target.tertiaryCategoryId && selectedTertiaryCategoryId === target.tertiaryCategoryId) {
          setSelectedTertiaryCategoryId(null);
        } else if (target.subCategoryId && selectedSubCategoryId === target.subCategoryId) {
          setSelectedSubCategoryId(null);
          setSelectedTertiaryCategoryId(null);
        } else if (!target.subCategoryId && selectedCategoryId === target.categoryId) {
          setSelectedCategoryId(null);
          setSelectedSubCategoryId(null);
          setSelectedTertiaryCategoryId(null);
        }
        showToast(t("wb.maintainRemovedEmptyCat", { name: res.removedName }), {
          actionLabel: t("wb.maintainUndo"),
          onAction: () => {
            const undone = maintenance.undo();
            if (undone) {
              showToast(t("wb.maintainUndone"));
            }
          },
        });
      }
    },
    [
      maintenance,
      selectedCategoryId,
      selectedSubCategoryId,
      selectedTertiaryCategoryId,
      showToast,
      t,
    ],
  );

  const handlePruneEmptyCategories = useCallback(() => {
    const res = maintenance.pruneEmptyCategories(activeScope.id, activeScope.name);
    if (res.removedCount > 0) {
      setSelectedCategoryId(null);
      setSelectedSubCategoryId(null);
      setSelectedTertiaryCategoryId(null);
      showToast(t("wb.maintainPrunedEmptyCats", { count: res.removedCount }), {
        actionLabel: t("wb.maintainUndo"),
        onAction: () => {
          const undone = maintenance.undo();
          if (undone) {
            showToast(t("wb.maintainUndone"));
          }
        },
      });
    }
  }, [activeScope.id, activeScope.name, maintenance, showToast, t]);

  const handleSaveMaintenance = useCallback(
    async (exitAfterSave = false) => {
      const result = await maintenance.saveChanges();
      if (result.ok) {
        showToast(t("wb.maintainSaveSuccess", { count: result.updatedCount }));
        if (exitAfterSave) {
          maintenance.discardAndExit();
        }
      } else {
        showToast(
          t("wb.maintainSaveError", { error: result.error ?? "Unknown error" }),
          { durationMs: 5000 },
        );
      }
    },
    [maintenance, showToast, t],
  );

  useEffect(() => {
    if (!maintenance.exitConfirmOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        maintenance.cancelExitConfirm();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [maintenance]);

  const renderCard = (
    link: ResourceLink,
    keyPrefix: string,
    pathBadges?: { key: string; label: string }[],
    deleteTarget?: LinkDeleteTarget,
  ) => {
    const isDeprecated = link.status === "deprecated";
    const badge = getSiteBadge(link.title, link.url);
    const colors = getBadgeColors(badge.colorIndex);
    const stacks = (link.techStack ?? [])
      .filter((s) => s !== "General")
      .slice(0, 2);
    const previewTags =
      !link.toolType && stacks.length === 0
        ? (link.tags ?? []).filter((tag) => !tag.startsWith("@")).slice(0, 2)
        : [];
    const hasMicroTags =
      !pathBadges &&
      (isDeprecated ||
        Boolean(link.toolType) ||
        stacks.length > 0 ||
        previewTags.length > 0);

    return (
      <article
        key={`${keyPrefix}-${link.id}`}
        className={`rw-card${isDeprecated ? " rw-card-deprecated" : ""}`}
        data-status={isDeprecated ? "deprecated" : "active"}
      >
        {/* Subtle GPU-composited hover ambient layers (zero backdrop-blur / zero pulse) */}
        <span className="rw-card-glow-diag" aria-hidden="true" />
        <span className="rw-card-glow-radial" aria-hidden="true" />

        {/* Header: badge + stretched-link title + copy action & subtle 3-dot accent */}
        <div className="rw-card-header">
          <div className="rw-card-title-wrap">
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
            <a
              className="rw-card-link"
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              title={link.url}
            >
              <span className="rw-card-title">{link.title}</span>
            </a>
          </div>

          <div className="rw-card-header-right">
            <button
              type="button"
              className="rw-card-icon-btn"
              aria-label={t("wb.copyUrl")}
              title={t("wb.copyUrl")}
              onClick={() => handleCopyUrl(link.url)}
            >
              <Copy size={13} />
            </button>
            {import.meta.env.DEV && maintenance.isMaintenanceMode && deleteTarget && (
              <>
                <button
                  type="button"
                  className={`rw-card-icon-btn rw-card-status-btn${
                    isDeprecated ? " rw-card-status-btn-deprecated" : ""
                  }`}
                  aria-pressed={isDeprecated}
                  aria-label={t(
                    isDeprecated
                      ? "wb.maintainRestoreAria"
                      : "wb.maintainDeprecateAria",
                    { title: link.title },
                  )}
                  title={t(
                    isDeprecated
                      ? "wb.maintainRestoreTitle"
                      : "wb.maintainDeprecateTitle",
                  )}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleLinkStatus(deleteTarget, link);
                  }}
                >
                  {isDeprecated ? (
                    <RotateCcw size={13} aria-hidden="true" />
                  ) : (
                    <Ban size={13} aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  className="rw-card-icon-btn rw-card-delete-btn"
                  aria-label={t("wb.maintainDeleteAria", { title: link.title })}
                  title={t("wb.maintainDeleteTitle")}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteLink(deleteTarget, link.title);
                  }}
                >
                  <Trash2 size={13} aria-hidden="true" />
                </button>
              </>
            )}
            <span className="rw-card-dots" aria-hidden="true">
              <span className="rw-card-dot rw-card-dot-1" />
              <span className="rw-card-dot rw-card-dot-2" />
              <span className="rw-card-dot rw-card-dot-3" />
            </span>
          </div>
        </div>

        {/* Middle: concise 2-line description + compact monospace domain */}
        <div className="rw-card-body">
          {link.description && (
            <p className="rw-card-desc">{link.description}</p>
          )}
          <span className="rw-card-domain" title={link.url}>
            {badge.domain}
          </span>
        </div>

        {/* Footer: single-row tags / cross-scope badges + icon-only sheen-sweep capsule */}
        <div className="rw-card-footer">
          <div className="rw-card-footer-tags">
            {hasMicroTags && (
              <div className="rw-micro-tags">
                {isDeprecated && (
                  <span
                    className="rw-micro-tag rw-micro-tag-deprecated"
                    title={t("wb.statusDeprecatedHint")}
                  >
                    {t("wb.statusDeprecated")}
                  </span>
                )}
                {link.toolType && (
                  <span className="rw-micro-tag rw-micro-tag-type">
                    {link.toolType}
                  </span>
                )}
                {stacks.map((stack) => (
                  <span key={stack} className="rw-micro-tag">
                    {stack}
                  </span>
                ))}
                {previewTags.map((tag) => (
                  <span key={tag} className="rw-micro-tag">
                    {tag}
                  </span>
                ))}
              </div>
            )}

            {pathBadges && pathBadges.length > 0 && (
              <div className="rw-path-badges">
                {isDeprecated && (
                  <span
                    className="rw-micro-tag rw-micro-tag-deprecated"
                    title={t("wb.statusDeprecatedHint")}
                  >
                    {t("wb.statusDeprecated")}
                  </span>
                )}
                {pathBadges.map((b) => (
                  <span key={b.key} className="rw-path-badge" title={b.label}>
                    {b.label}
                  </span>
                ))}
              </div>
            )}
          </div>

          <span className="rw-visit-pill" aria-hidden="true">
            <span className="rw-visit-sheen" />
            <ArrowRight size={13} className="rw-visit-arrow" />
          </span>
        </div>
      </article>
    );
  };

  return (
    <div className="rw-shell" ref={shellRef}>
      {/* Accessible sr-only h1 per DESIGN.md Content-First rule */}
      <h1 className="sr-only">{t("lib.title")}</h1>

      {/* Compact single-row top toolbar + optional DEV-only maintenance bar */}
      <div className="rw-sticky-top" ref={toolbarRef}>
        <div
          className="rw-toolbar"
          role="toolbar"
          aria-label={t("lib.toolbar")}
        >
          <button
            type="button"
            className="rw-mobile-nav-btn"
            aria-label={t("wb.toggleCategories")}
            aria-expanded={mobileNavOpen}
            onClick={() => setMobileNavOpen((open) => !open)}
          >
            <Menu size={16} />
          </button>

          {/* Usage Scope Tabs (dynamically driven by src/data/resources/) */}
          <div
            className="rw-scene-tabs"
            role="tablist"
            aria-label={t("wb.scopes")}
          >
            {activeScopes.map((scope) => {
              const count = countScopeStats([scope]).links;
              const label = formatBilingualLabel(scope.name, isZh);
              return (
                <button
                  key={scope.id}
                  type="button"
                  role="tab"
                  className="rw-scene-tab"
                  aria-selected={activeScope.id === scope.id}
                  onClick={() => handleSwitchScope(scope.id)}
                >
                  <span>{label}</span>
                  <span className="rw-scene-tab-count">{count}</span>
                </button>
              );
            })}
          </div>

          {/* Search box + lightweight cross-scope toggle */}
          <div className="rw-search-group">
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

            <button
              type="button"
              className="rw-scope-toggle-btn"
              aria-pressed={crossScopeSearch}
              title={t("wb.crossScopeHint")}
              onClick={() => setCrossScopeSearch((prev) => !prev)}
            >
              <Globe size={13} aria-hidden="true" />
              <span>{t("wb.crossScope")}</span>
            </button>
          </div>

          {/* Right Actions */}
          <div className="rw-toolbar-actions">
            <button
              type="button"
              className="rw-btn rw-btn-primary"
              onClick={() => setImportModalOpen(true)}
            >
              <Upload size={14} aria-hidden="true" />
              <span>{t("wb.importParseHtml")}</span>
            </button>

            <button
              type="button"
              className="rw-btn"
              onClick={handleExportChromeHtml}
            >
              <Download size={14} aria-hidden="true" />
              <span>{t("wb.exportChromeHtml")}</span>
            </button>

            {import.meta.env.DEV && maintenance.isDevAvailable && (
              <button
                type="button"
                className={`rw-btn rw-maintain-toggle-btn${
                  maintenance.isMaintenanceMode ? " rw-maintain-toggle-active" : ""
                }`}
                aria-pressed={maintenance.isMaintenanceMode}
                title={t("wb.maintainToggleHint")}
                onClick={maintenance.toggleMaintenance}
              >
                <Wrench size={14} aria-hidden="true" />
                <span>{t("wb.maintainToggle")}</span>
              </button>
            )}

            <ToolHelpButton toolId="resources" />
          </div>
        </div>

        {/* DEV-Only Maintenance Status Bar (never rendered when idle or in production) */}
        {import.meta.env.DEV && maintenance.isMaintenanceMode && (
          <div
            className="rw-maintain-bar"
            role="region"
            aria-label={t("wb.maintainBadge")}
          >
            <div className="rw-maintain-bar-left">
              <span className="rw-maintain-badge">{t("wb.maintainBadge")}</span>
              <span className="rw-maintain-stat">
                {t("wb.maintainStatsSummary", {
                  added: maintenance.addedCount,
                  updated: maintenance.updatedCount,
                  deleted: maintenance.deletedCount,
                })}
              </span>
              {maintenance.dirtyScopeIds.length > 0 && (
                <span className="rw-maintain-stat rw-maintain-stat-muted">
                  {t("wb.maintainDirtyFiles", {
                    count: maintenance.dirtyScopeIds.length,
                  })}
                </span>
              )}
              {emptyCategoryCount > 0 && (
                <button
                  type="button"
                  className="rw-maintain-chip-btn"
                  disabled={maintenance.isSaving}
                  onClick={handlePruneEmptyCategories}
                >
                  <FolderMinus size={13} aria-hidden="true" />
                  <span>
                    {t("wb.maintainPruneEmpty", { count: emptyCategoryCount })}
                  </span>
                </button>
              )}
            </div>

            <div className="rw-maintain-bar-right">
              <button
                type="button"
                className="rw-btn rw-maintain-action-btn rw-maintain-add-btn"
                disabled={maintenance.isSaving}
                onClick={() =>
                  setAddModalTarget({
                    scopeId: activeScope.id,
                    ...(selectedCategoryId ? { categoryId: selectedCategoryId } : {}),
                    ...(selectedSubCategoryId
                      ? { subCategoryId: selectedSubCategoryId }
                      : {}),
                    ...(selectedTertiaryCategoryId
                      ? { tertiaryCategoryId: selectedTertiaryCategoryId }
                      : {}),
                  })
                }
              >
                <Plus size={13} aria-hidden="true" />
                <span>{t("wb.maintainAddResource")}</span>
              </button>

              <button
                type="button"
                className="rw-btn rw-maintain-action-btn"
                disabled={!maintenance.canUndo || maintenance.isSaving}
                onClick={handleUndo}
              >
                <Undo2 size={13} aria-hidden="true" />
                <span>{t("wb.maintainUndo")}</span>
              </button>

              <button
                type="button"
                className="rw-btn rw-maintain-action-btn"
                disabled={!maintenance.hasUnsavedChanges || maintenance.isSaving}
                onClick={handleRevertAll}
              >
                <RotateCcw size={13} aria-hidden="true" />
                <span>{t("wb.maintainRevertAll")}</span>
              </button>

              <button
                type="button"
                className="rw-btn rw-btn-primary rw-maintain-action-btn"
                disabled={!maintenance.hasUnsavedChanges || maintenance.isSaving}
                onClick={() => void handleSaveMaintenance(false)}
              >
                {maintenance.isSaving ? (
                  <Loader2 size={13} className="rw-spin" aria-hidden="true" />
                ) : (
                  <Save size={13} aria-hidden="true" />
                )}
                <span>
                  {maintenance.isSaving
                    ? t("wb.maintainSaving")
                    : t("wb.maintainSave")}
                </span>
              </button>

              <button
                type="button"
                className="rw-btn rw-maintain-action-btn"
                disabled={maintenance.isSaving}
                onClick={maintenance.requestExitMaintenance}
              >
                <LogOut size={13} aria-hidden="true" />
                <span>{t("wb.maintainExit")}</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Main Two-Column Body */}
      <div className="rw-body">
        {/* Left Collapsible Category Tree Sidebar (Current Usage Scope 00~11) */}
        <aside
          className={`rw-sidebar${mobileNavOpen ? " rw-mobile-open" : ""}`}
          aria-label={t("wb.categoryTree")}
        >
          <div className="rw-sidebar-header">
            <span className="rw-sidebar-scope-title">
              {formatBilingualLabel(activeScope.name, isZh)}
            </span>

            <div className="rw-sidebar-header-actions">
              <button
                type="button"
                className="rw-sidebar-icon-btn"
                aria-label={
                  allExpanded ? t("wb.collapseAll") : t("wb.expandAll")
                }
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
          </div>

          <nav
            className="rw-tree-scroll"
            ref={treeScrollRef}
            aria-label={t("wb.categoryTree")}
          >
            {sidebarCategories.map((cat) => {
              const catLinkCount = countCategoryLinks(cat);
              const expanded =
                (!crossScopeSearch && isSearching) ||
                expandedCatIds.has(cat.id);
              const isCatSelected =
                selectedCategoryId === cat.id &&
                !selectedSubCategoryId &&
                !selectedTertiaryCategoryId;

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
                          setSelectedTertiaryCategoryId(null);
                        } else {
                          setSelectedCategoryId(cat.id);
                          setSelectedSubCategoryId(null);
                          setSelectedTertiaryCategoryId(null);
                          setExpandedCatIds((prev) =>
                            new Set(prev).add(cat.id),
                          );
                        }
                        setMobileNavOpen(false);
                        resetViewportScroll();
                      }}
                    >
                      <span className="rw-tree-label">{cat.name}</span>
                      <span className="rw-tree-count">{catLinkCount}</span>
                    </button>
                  </div>

                  {expanded && cat.subCategories.length > 0 && (
                    <div className="rw-tree-sub-list">
                      {cat.subCategories.map((sub) => {
                        const hasTertiaries = Boolean(
                          sub.subCategories && sub.subCategories.length > 0,
                        );
                        const subExpanded =
                          hasTertiaries &&
                          ((!crossScopeSearch && isSearching) ||
                            expandedSubIds.has(sub.id));
                        const subLinkCount = countSubCategoryLinks(sub);
                        const isSubSelected =
                          selectedSubCategoryId === sub.id &&
                          !selectedTertiaryCategoryId;

                        return (
                          <div key={sub.id}>
                            <div className="rw-tree-sub-row">
                              {hasTertiaries && (
                                <button
                                  type="button"
                                  className="rw-tree-toggle rw-tree-sub-toggle"
                                  aria-expanded={subExpanded}
                                  aria-label={sub.name}
                                  onClick={() => toggleSubExpand(sub.id)}
                                >
                                  {subExpanded ? (
                                    <ChevronDown size={12} />
                                  ) : (
                                    <ChevronRight size={12} />
                                  )}
                                </button>
                              )}
                              <button
                                type="button"
                                className="rw-tree-sub-btn"
                                aria-current={
                                  isSubSelected ? "true" : undefined
                                }
                                title={sub.name}
                                onClick={() => {
                                  if (isSubSelected) {
                                    setSelectedSubCategoryId(null);
                                    setSelectedTertiaryCategoryId(null);
                                  } else {
                                    setSelectedCategoryId(cat.id);
                                    setSelectedSubCategoryId(sub.id);
                                    setSelectedTertiaryCategoryId(null);
                                    if (hasTertiaries) {
                                      setExpandedSubIds((prev) =>
                                        new Set(prev).add(sub.id),
                                      );
                                    }
                                  }
                                  setMobileNavOpen(false);
                                  resetViewportScroll();
                                }}
                              >
                                <span className="rw-tree-label">
                                  {sub.name}
                                </span>
                                <span className="rw-tree-count">
                                  {subLinkCount}
                                </span>
                              </button>
                            </div>

                            {subExpanded && sub.subCategories && (
                              <div className="rw-tree-tert-list">
                                {sub.subCategories.map((tert) => {
                                  const isTertSelected =
                                    selectedTertiaryCategoryId === tert.id;
                                  return (
                                    <button
                                      key={tert.id}
                                      type="button"
                                      className="rw-tree-tert-btn"
                                      aria-current={
                                        isTertSelected ? "true" : undefined
                                      }
                                      title={tert.name}
                                      onClick={() => {
                                        if (isTertSelected) {
                                          setSelectedTertiaryCategoryId(null);
                                        } else {
                                          setSelectedCategoryId(cat.id);
                                          setSelectedSubCategoryId(sub.id);
                                          setSelectedTertiaryCategoryId(
                                            tert.id,
                                          );
                                        }
                                        setMobileNavOpen(false);
                                        resetViewportScroll();
                                      }}
                                    >
                                      <span className="rw-tree-label">
                                        {tert.name}
                                      </span>
                                      <span className="rw-tree-count">
                                        {tert.links.length}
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
                  )}
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Right Main Card Area */}
        <section className="rw-main" aria-label={t("lib.title")}>
          {!showCrossScopeGrid &&
            (facetOptions.techStacks.length > 0 ||
              facetOptions.toolTypes.length > 0) && (
              <div className="rw-facet-bar">
                {facetOptions.techStacks.length > 0 && (
                  <select
                    className="rw-facet-select"
                    aria-label={t("wb.techStackFilter")}
                    value={selectedTechStack}
                    onChange={(e) => setSelectedTechStack(e.target.value)}
                  >
                    <option value="">{t("wb.allTechStacks")}</option>
                    {facetOptions.techStacks.map((stack) => (
                      <option key={stack} value={stack}>
                        {stack}
                      </option>
                    ))}
                  </select>
                )}

                {facetOptions.toolTypes.length > 0 && (
                  <select
                    className="rw-facet-select"
                    aria-label={t("wb.toolTypeFilter")}
                    value={selectedToolType}
                    onChange={(e) => setSelectedToolType(e.target.value)}
                  >
                    <option value="">{t("wb.allToolTypes")}</option>
                    {facetOptions.toolTypes.map((tt) => (
                      <option key={tt} value={tt}>
                        {tt}
                      </option>
                    ))}
                  </select>
                )}

                {(selectedTechStack ||
                  selectedToolType ||
                  selectedCategoryId ||
                  selectedSubCategoryId ||
                  selectedTertiaryCategoryId) && (
                  <button
                    type="button"
                    className="rw-active-filter-clear"
                    onClick={() => {
                      setSelectedCategoryId(null);
                      setSelectedSubCategoryId(null);
                      setSelectedTertiaryCategoryId(null);
                      setSelectedTechStack("");
                      setSelectedToolType("");
                    }}
                  >
                    {t("lib.resetFilters")}
                  </button>
                )}
              </div>
            )}

          {(selectedCategoryId ||
            selectedSubCategoryId ||
            selectedTertiaryCategoryId) &&
            !showCrossScopeGrid &&
            facetOptions.techStacks.length === 0 &&
            facetOptions.toolTypes.length === 0 && (
              <div className="rw-active-filter-bar">
                <span>{t("wb.filteredView")}</span>
                <button
                  type="button"
                  className="rw-active-filter-clear"
                  onClick={() => {
                    setSelectedCategoryId(null);
                    setSelectedSubCategoryId(null);
                    setSelectedTertiaryCategoryId(null);
                  }}
                >
                  {t("lib.resetFilters")}
                </button>
              </div>
            )}

          {showCrossScopeGrid ? (
            crossScopeResults.length === 0 ? (
              <div className="rw-empty">
                <strong>{t("lib.noMatchingResources")}</strong>
                <span>{t("lib.noMatchingHint")}</span>
              </div>
            ) : (
              <>
                <div className="rw-active-filter-bar">
                  <span>
                    {t("wb.crossScopeResultCount", {
                      count: crossScopeResults.length,
                    })}
                  </span>
                </div>
                <div className="rw-card-grid">
                  {crossScopeResults.map((item) =>
                    renderCard(
                      item.link,
                      item.tertiaryCategoryId ?? item.subCategoryId,
                      item.paths.map((p) => ({
                        key: `${p.scopeId}-${p.categoryId}-${p.subCategoryId}-${p.tertiaryCategoryId ?? ""}`,
                        label: p.tertiaryCategoryName
                          ? `${formatBilingualLabel(p.scopeName, isZh)} · ${p.subCategoryName} / ${p.tertiaryCategoryName}`
                          : `${formatBilingualLabel(p.scopeName, isZh)} · ${p.subCategoryName}`,
                      })),
                      {
                        scopeId: item.scopeId,
                        categoryId: item.categoryId,
                        subCategoryId: item.subCategoryId,
                        tertiaryCategoryId: item.tertiaryCategoryId,
                        linkId: item.link.id,
                      },
                    ),
                  )}
                </div>
              </>
            )
          ) : visibleCategories.length === 0 ? (
            <div className="rw-empty">
              <strong>{t("lib.noMatchingResources")}</strong>
              <span>{t("lib.noMatchingHint")}</span>
            </div>
          ) : (
            visibleCategories.map((cat) => (
              <div
                key={cat.id}
                id={`rw-cat-${cat.id}`}
                className="rw-category-block"
              >
                <h2 className="rw-category-heading">
                  <span>{cat.name}</span>
                  {import.meta.env.DEV && maintenance.isMaintenanceMode && isCategoryEmpty(cat) && (
                    <button
                      type="button"
                      className="rw-empty-cat-remove-btn"
                      onClick={() =>
                        handleRemoveEmptyCategory({
                          scopeId: activeScope.id,
                          categoryId: cat.id,
                        })
                      }
                    >
                      <FolderMinus size={12} aria-hidden="true" />
                      <span>{t("wb.maintainRemoveEmptyCat")}</span>
                    </button>
                  )}
                </h2>

                {cat.subCategories.map((sub) => (
                  <div
                    key={sub.id}
                    id={`rw-sub-${sub.id}`}
                    className="rw-sub-block"
                  >
                    <h3 className="rw-sub-heading">
                      <span>{sub.name}</span>
                      <span className="rw-tree-count">
                        ({countSubCategoryLinks(sub)})
                      </span>
                      {import.meta.env.DEV &&
                        maintenance.isMaintenanceMode &&
                        !(sub.subCategories && sub.subCategories.length > 0) && (
                          <button
                            type="button"
                            className="rw-cat-quick-add-btn"
                            aria-label={`${t("wb.maintainAddInCategory")}: ${sub.name}`}
                            title={t("wb.maintainAddInCategory")}
                            onClick={() =>
                              setAddModalTarget({
                                scopeId: activeScope.id,
                                categoryId: cat.id,
                                subCategoryId: sub.id,
                              })
                            }
                          >
                            <Plus size={12} aria-hidden="true" />
                          </button>
                        )}
                      {import.meta.env.DEV && maintenance.isMaintenanceMode && isSubCategoryEmpty(sub) && (
                        <button
                          type="button"
                          className="rw-empty-cat-remove-btn"
                          onClick={() =>
                            handleRemoveEmptyCategory({
                              scopeId: activeScope.id,
                              categoryId: cat.id,
                              subCategoryId: sub.id,
                            })
                          }
                        >
                          <FolderMinus size={12} aria-hidden="true" />
                          <span>{t("wb.maintainRemoveEmptyCat")}</span>
                        </button>
                      )}
                    </h3>

                    {sub.links && sub.links.length > 0 && (
                      <div className="rw-card-grid">
                        {sub.links.map((link) =>
                          renderCard(link, sub.id, undefined, {
                            scopeId: activeScope.id,
                            categoryId: cat.id,
                            subCategoryId: sub.id,
                            linkId: link.id,
                          }),
                        )}
                      </div>
                    )}

                    {sub.subCategories &&
                      sub.subCategories.length > 0 &&
                      sub.subCategories.map((tert) => (
                        <div
                          key={tert.id}
                          id={`rw-tert-${tert.id}`}
                          className="rw-tert-block"
                        >
                          <h4 className="rw-tert-heading">
                            <span>{tert.name}</span>
                            <span className="rw-tree-count">
                              ({tert.links.length})
                            </span>
                            {import.meta.env.DEV && maintenance.isMaintenanceMode && (
                              <button
                                type="button"
                                className="rw-cat-quick-add-btn"
                                aria-label={`${t("wb.maintainAddInCategory")}: ${tert.name}`}
                                title={t("wb.maintainAddInCategory")}
                                onClick={() =>
                                  setAddModalTarget({
                                    scopeId: activeScope.id,
                                    categoryId: cat.id,
                                    subCategoryId: sub.id,
                                    tertiaryCategoryId: tert.id,
                                  })
                                }
                              >
                                <Plus size={12} aria-hidden="true" />
                              </button>
                            )}
                            {import.meta.env.DEV &&
                              maintenance.isMaintenanceMode &&
                              tert.links.length === 0 && (
                                <button
                                  type="button"
                                  className="rw-empty-cat-remove-btn"
                                  onClick={() =>
                                    handleRemoveEmptyCategory({
                                      scopeId: activeScope.id,
                                      categoryId: cat.id,
                                      subCategoryId: sub.id,
                                      tertiaryCategoryId: tert.id,
                                    })
                                  }
                                >
                                  <FolderMinus size={12} aria-hidden="true" />
                                  <span>{t("wb.maintainRemoveEmptyCat")}</span>
                                </button>
                              )}
                          </h4>
                          {tert.links.length > 0 && (
                            <div className="rw-card-grid">
                              {tert.links.map((link) =>
                                renderCard(link, tert.id, undefined, {
                                  scopeId: activeScope.id,
                                  categoryId: cat.id,
                                  subCategoryId: sub.id,
                                  tertiaryCategoryId: tert.id,
                                  linkId: link.id,
                                }),
                              )}
                            </div>
                          )}
                        </div>
                      ))}
                  </div>
                ))}
              </div>
            ))
          )}
        </section>
      </div>

      {/* Fixed-Dimension Chrome Bookmarks Import, Merge & System Format Modal */}
      {importModalOpen && (
        <BookmarkImportModal
          existingScopes={activeScopes}
          defaultTargetScopeId={activeScope.id}
          onNotify={showToast}
          onClose={() => setImportModalOpen(false)}
        />
      )}

      {/* DEV-Only Add Resource Fixed-Dimension Modal */}
      {import.meta.env.DEV && maintenance.isMaintenanceMode && addModalTarget && (
        <AddResourceModal
          scopes={activeScopes}
          initialTarget={addModalTarget}
          onAdd={maintenance.addLink}
          onAddedSuccess={handleAddedSuccess}
          onClose={() => setAddModalTarget(null)}
        />
      )}

      {/* DEV-Only Unsaved Maintenance Exit Confirmation Dialog */}
      {import.meta.env.DEV && maintenance.exitConfirmOpen && (
        <div
          className="rw-modal-backdrop"
          role="presentation"
          onClick={maintenance.cancelExitConfirm}
        >
          <div
            className="rw-confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="rw-maintain-exit-title"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 id="rw-maintain-exit-title" className="rw-confirm-title">
              {t("wb.maintainExitTitle")}
            </h2>
            <p className="rw-confirm-desc">
              {t("wb.maintainExitDesc", {
                added: maintenance.addedCount,
                updated: maintenance.updatedCount,
                deleted: maintenance.deletedCount,
                files: maintenance.dirtyScopeIds.length,
              })}
            </p>
            <div className="rw-confirm-actions">
              <button
                type="button"
                className="rw-btn"
                disabled={maintenance.isSaving}
                onClick={maintenance.cancelExitConfirm}
              >
                {t("lib.cancel")}
              </button>
              <button
                type="button"
                className="rw-btn rw-btn-danger"
                disabled={maintenance.isSaving}
                onClick={maintenance.discardAndExit}
              >
                {t("wb.maintainDiscardAndExit")}
              </button>
              <button
                type="button"
                className="rw-btn rw-btn-primary"
                disabled={maintenance.isSaving}
                onClick={() => void handleSaveMaintenance(true)}
              >
                {maintenance.isSaving
                  ? t("wb.maintainSaving")
                  : t("wb.maintainSaveAndExit")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Lightweight Toast (supports optional Undo action) */}
      {toastState && (
        <div className="rw-toast" role="status" aria-live="polite">
          <span className="rw-toast-message">{toastState.message}</span>
          {toastState.actionLabel && toastState.onAction && (
            <button
              type="button"
              className="rw-toast-action"
              onClick={() => {
                const action = toastState.onAction;
                dismissToast();
                action?.();
              }}
            >
              {toastState.actionLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
