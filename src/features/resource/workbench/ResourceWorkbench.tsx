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
  ChevronDown,
  ChevronRight,
  ChevronsDownUp,
  ChevronsUpDown,
  Copy,
  Download,
  Globe,
  Menu,
  Search,
  Upload,
  X,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { RESOURCE_SCOPES } from "../../../data/resources/index.ts";
import type { ResourceLink } from "../../../types/resource.ts";
import {
  countScopeStats,
  serializeScopesToChromeHtml,
} from "../../../utils/resourceBookmarkImporter.ts";
import { ToolHelpButton } from "../../../components/help/ToolHelpButton.tsx";
import {
  filterScopeCategories,
  formatBilingualLabel,
  getBadgeColors,
  getSiteBadge,
  searchDeduplicatedScopes,
} from "./workbenchDomain.ts";
import { BookmarkImportModal } from "./BookmarkImportModal.tsx";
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
      return { scopeId: "software-engineer", query: "", crossScope: false };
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

  const initial = useMemo(
    () => initialFromLegacyCategory(legacyCategory),
    [legacyCategory],
  );

  // Strictly pure in-memory UI state — zero localStorage / sessionStorage / IndexedDB
  const [activeScopeId, setActiveScopeId] = useState<string>(initial.scopeId);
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
  const [expandedCatIds, setExpandedCatIds] = useState<Set<string>>(() => {
    const first = RESOURCE_SCOPES.find((s) => s.id === initial.scopeId)
      ?.categories[0];
    return first ? new Set([first.id]) : new Set();
  });
  const [mobileNavOpen, setMobileNavOpen] = useState<boolean>(false);
  const [importModalOpen, setImportModalOpen] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string>("");

  const toastTimerRef = useRef<number | undefined>(undefined);
  const preSearchExpandedRef = useRef<Set<string> | null>(null);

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

  const activeScope = useMemo(
    () =>
      RESOURCE_SCOPES.find((s) => s.id === activeScopeId) ?? RESOURCE_SCOPES[0],
    [activeScopeId],
  );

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

  // Main pane categories for single-scope browsing
  const visibleCategories = useMemo(() => {
    if (showCrossScopeGrid) return [];
    return filterScopeCategories(activeScope, {
      query,
      selectedCategoryId,
      selectedSubCategoryId,
    });
  }, [
    showCrossScopeGrid,
    activeScope,
    query,
    selectedCategoryId,
    selectedSubCategoryId,
  ]);

  // Cross-scope deduplicated search results with multi-scope provenance path badges
  const crossScopeResults = useMemo(() => {
    if (!showCrossScopeGrid) return [];
    return searchDeduplicatedScopes(RESOURCE_SCOPES, query);
  }, [showCrossScopeGrid, query]);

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

  const handleSwitchScope = (scopeId: string) => {
    setActiveScopeId(scopeId);
    setSelectedCategoryId(null);
    setSelectedSubCategoryId(null);
    setMobileNavOpen(false);
    const nextScope = RESOURCE_SCOPES.find((s) => s.id === scopeId);
    if (nextScope?.categories[0]) {
      setExpandedCatIds(new Set([nextScope.categories[0].id]));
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
    () => sidebarCategories.map((c) => c.id),
    [sidebarCategories],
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

  const renderCard = (
    link: ResourceLink,
    keyPrefix: string,
    pathBadges?: { key: string; label: string }[],
  ) => {
    const badge = getSiteBadge(link.title, link.url);
    const colors = getBadgeColors(badge.colorIndex);

    return (
      <article key={`${keyPrefix}-${link.id}`} className="rw-card">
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

          <div className="rw-card-actions">
            <button
              type="button"
              className="rw-card-icon-btn"
              aria-label={t("wb.copyUrl")}
              title={t("wb.copyUrl")}
              onClick={() => handleCopyUrl(link.url)}
            >
              <Copy size={13} />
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
    <div className="rw-shell">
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

        {/* Usage Scope Tabs (dynamically driven by src/data/resources/) */}
        <div
          className="rw-scene-tabs"
          role="tablist"
          aria-label={t("wb.scopes")}
        >
          {RESOURCE_SCOPES.map((scope) => {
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

          <ToolHelpButton toolId="resources" />
        </div>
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

          <nav className="rw-tree-scroll" aria-label={t("wb.categoryTree")}>
            {sidebarCategories.map((cat) => {
              const catLinkCount = cat.subCategories.reduce(
                (sum, s) => sum + s.links.length,
                0,
              );
              const expanded =
                (!crossScopeSearch && isSearching) || expandedCatIds.has(cat.id);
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
          </nav>
        </aside>

        {/* Right Main Card Area */}
        <section className="rw-main" aria-label={t("lib.title")}>
          {(selectedCategoryId || selectedSubCategoryId) && !showCrossScopeGrid && (
            <div className="rw-active-filter-bar">
              <span>{t("wb.filteredView")}</span>
              <button
                type="button"
                className="rw-active-filter-clear"
                onClick={() => {
                  setSelectedCategoryId(null);
                  setSelectedSubCategoryId(null);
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
                      item.subCategoryId,
                      item.paths.map((p) => ({
                        key: `${p.scopeId}-${p.categoryId}-${p.subCategoryId}`,
                        label: `${formatBilingualLabel(p.scopeName, isZh)} · ${p.subCategoryName}`,
                      })),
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
                <h2 className="rw-category-heading">{cat.name}</h2>

                {cat.subCategories.map((sub) => (
                  <div
                    key={sub.id}
                    id={`rw-sub-${sub.id}`}
                    className="rw-sub-block"
                  >
                    <h3 className="rw-sub-heading">
                      <span>{sub.name}</span>
                      <span className="rw-tree-count">({sub.links.length})</span>
                    </h3>
                    <div className="rw-card-grid">
                      {sub.links.map((link) => renderCard(link, sub.id))}
                    </div>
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
          existingScopes={RESOURCE_SCOPES}
          defaultTargetScopeId={activeScope.id}
          onNotify={showToast}
          onClose={() => setImportModalOpen(false)}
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
