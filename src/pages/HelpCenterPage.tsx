/**
 * @file Global Help Center page (/help and /help/:toolId, plus ?tool=xxx).
 * Content-First two-column layout: compact search bar, fixed-width collapsible
 * module tree sidebar (reused inside mobile drawer on narrow screens), and
 * structured right guide viewer with direct tool launch.
 *
 * 全局帮助中心页面：内容优先双栏布局（紧凑搜索栏 + 左侧固定宽度可折叠模块树形目录 + 右侧指南正文），
 * 移动端复用同一套树形目录组件并在抽屉中展示，点击具体工具后自动收起抽屉。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ArrowUpRight, Menu, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ToolPageLayout } from "../components/Tools";
import {
  HelpDirectoryTree,
  ToolGuideContent,
  type HelpGuideGroup,
} from "../components/help";
import { SidebarDrawer } from "../components/ui/Sidebar/Sidebar";
import { getToolGuides, type ToolGuide } from "../data/toolGuides";
import { useCatalogTranslation } from "../i18n/useCatalogTranslation";
import { categories, getToolById } from "../registry";
import "./help-center.css";

function matchesGuideQuery(
  guide: ToolGuide,
  moduleName: string,
  normalizedQuery: string,
): boolean {
  if (!normalizedQuery) return true;
  const haystack = [
    guide.toolId,
    guide.name,
    guide.summary,
    moduleName,
    ...guide.quickStart,
    ...guide.features.flatMap((f) => [f.title, f.description]),
    ...(guide.shortcuts ?? []).flatMap((s) => [s.keys, s.action]),
    ...(guide.tipsOrLimits ?? []),
    ...(guide.faq ?? []).flatMap((item) => [item.q, item.a]),
  ]
    .join(" ")
    .toLowerCase();
  return haystack.includes(normalizedQuery);
}

export default function HelpCenterPage() {
  const { t, i18n } = useTranslation(["common", "resources"]);
  const copy = useCatalogTranslation();
  const { toolId: routeToolId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const resolveModuleName = useCallback(
    (moduleId: string) =>
      moduleId === "resources"
        ? t("resources:lib.title")
        : copy.category(moduleId, "name"),
    [copy, t],
  );

  const [query, setQuery] = useState("");
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const allGuides = useMemo(
    () => getToolGuides(i18n.resolvedLanguage),
    [i18n.resolvedLanguage],
  );

  const allModuleIds = useMemo(() => {
    const ids = categories
      .filter((category) => allGuides.some((g) => g.module === category.id))
      .map((category) => category.id);
    if (allGuides.some((g) => g.module === "resources")) {
      ids.push("resources");
    }
    return ids;
  }, [allGuides]);

  const normalizedQuery = query.trim().toLowerCase();
  const isSearching = normalizedQuery.length > 0;

  const filteredGuides = useMemo(
    () =>
      allGuides.filter((guide) =>
        matchesGuideQuery(
          guide,
          resolveModuleName(guide.module),
          normalizedQuery,
        ),
      ),
    [allGuides, resolveModuleName, normalizedQuery],
  );

  const groupedGuides = useMemo<HelpGuideGroup[]>(() => {
    const groups: HelpGuideGroup[] = [];
    for (const category of categories) {
      const items = filteredGuides.filter((g) => g.module === category.id);
      if (items.length > 0) {
        groups.push({
          moduleId: category.id,
          moduleName: resolveModuleName(category.id),
          guides: items,
        });
      }
    }
    const resourceItems = filteredGuides.filter((g) => g.module === "resources");
    if (resourceItems.length > 0) {
      groups.push({
        moduleId: "resources",
        moduleName: resolveModuleName("resources"),
        guides: resourceItems,
      });
    }
    return groups;
  }, [filteredGuides, resolveModuleName]);

  const requestedId = routeToolId ?? searchParams.get("tool") ?? "";
  const canonicalRequestedId = requestedId
    ? (getToolById(requestedId)?.id ?? requestedId)
    : "";

  const activeGuide = useMemo(() => {
    if (filteredGuides.length === 0) return undefined;
    if (canonicalRequestedId) {
      const found = filteredGuides.find(
        (g) => g.toolId === canonicalRequestedId,
      );
      if (found) return found;
    }
    return filteredGuides[0];
  }, [filteredGuides, canonicalRequestedId]);

  const activeTool = activeGuide
    ? getToolById(activeGuide.toolId)
    : undefined;

  // In-memory manual expand state (zero persistence); defaults to all active modules expanded.
  const [collapseState, setCollapseState] = useState<{
    expanded: Set<string>;
    syncedToolId: string;
  }>(() => ({
    expanded: new Set(allModuleIds),
    syncedToolId: activeGuide?.toolId ?? "",
  }));

  // Auto-expand the active tool's module whenever navigation lands on a new toolId
  // outside temporary search filtering (so clearing search restores pre-search collapse state).
  if (
    !isSearching &&
    activeGuide &&
    collapseState.syncedToolId !== activeGuide.toolId
  ) {
    const nextExpanded = new Set(collapseState.expanded);
    nextExpanded.add(activeGuide.module);
    setCollapseState({
      expanded: nextExpanded,
      syncedToolId: activeGuide.toolId,
    });
  }

  // Temporary collapse overrides while searching; automatically discarded when query changes
  // so clearing the search restores the user's pre-search manual collapse state untouched.
  const [searchOverrides, setSearchOverrides] = useState<{
    query: string;
    collapsed: Set<string>;
  }>({
    query: "",
    collapsed: new Set(),
  });

  const activeSearchCollapsed = useMemo(
    () =>
      searchOverrides.query === normalizedQuery
        ? searchOverrides.collapsed
        : new Set<string>(),
    [searchOverrides, normalizedQuery],
  );

  const effectiveExpandedModules = useMemo(() => {
    if (isSearching) {
      return new Set(
        groupedGuides
          .map((g) => g.moduleId)
          .filter((id) => !activeSearchCollapsed.has(id)),
      );
    }
    return collapseState.expanded;
  }, [isSearching, groupedGuides, activeSearchCollapsed, collapseState.expanded]);

  // Close mobile drawer automatically when resizing to desktop width.
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const media = window.matchMedia("(min-width: 901px)");
    const onDesktop = () => {
      if (media.matches) setMobileDrawerOpen(false);
    };
    media.addEventListener("change", onDesktop);
    return () => media.removeEventListener("change", onDesktop);
  }, []);

  // Normalize ?tool=xxx query param into canonical /help/:toolId.
  useEffect(() => {
    const queryTool = searchParams.get("tool");
    if (!routeToolId && queryTool) {
      const resolved = getToolById(queryTool)?.id ?? queryTool;
      navigate(`/help/${encodeURIComponent(resolved)}`, { replace: true });
    }
  }, [routeToolId, searchParams, navigate]);

  const handleToggleModule = (moduleId: string) => {
    if (isSearching) {
      const next = new Set(activeSearchCollapsed);
      if (next.has(moduleId)) {
        next.delete(moduleId);
      } else {
        next.add(moduleId);
      }
      setSearchOverrides({ query: normalizedQuery, collapsed: next });
      return;
    }
    setCollapseState((prev) => {
      const next = new Set(prev.expanded);
      if (next.has(moduleId)) {
        next.delete(moduleId);
      } else {
        next.add(moduleId);
      }
      return { ...prev, expanded: next };
    });
  };

  const handleExpandAll = () => {
    if (isSearching) {
      setSearchOverrides({ query: normalizedQuery, collapsed: new Set() });
      return;
    }
    setCollapseState((prev) => ({
      ...prev,
      expanded: new Set(groupedGuides.map((g) => g.moduleId)),
    }));
  };

  const handleCollapseAll = () => {
    if (isSearching) {
      setSearchOverrides({
        query: normalizedQuery,
        collapsed: new Set(groupedGuides.map((g) => g.moduleId)),
      });
      return;
    }
    setCollapseState((prev) => ({
      ...prev,
      expanded: new Set(),
    }));
  };

  const handleSelectTool = (nextToolId: string) => {
    navigate(`/help/${encodeURIComponent(nextToolId)}`);
    setMobileDrawerOpen(false);
  };

  const directoryTree = (
    <HelpDirectoryTree
      groups={groupedGuides}
      activeToolId={activeGuide?.toolId}
      expandedModules={effectiveExpandedModules}
      onToggleModule={handleToggleModule}
      onExpandAll={handleExpandAll}
      onCollapseAll={handleCollapseAll}
      onSelectTool={handleSelectTool}
    />
  );

  return (
    <ToolPageLayout
      title={t("help.title")}
      description={t("help.description")}
      className="hc-page"
    >
      {/* Compact single-row search & status toolbar (Content-First) */}
      <div className="hc-toolbar">
        {groupedGuides.length > 0 && (
          <button
            type="button"
            className="hc-mobile-trigger"
            aria-label={t("help.openDirectory")}
            aria-haspopup="dialog"
            aria-expanded={mobileDrawerOpen}
            onClick={() => setMobileDrawerOpen(true)}
          >
            <Menu size={16} aria-hidden="true" />
            <span className="hc-mobile-trigger-text">
              {activeGuide ? activeGuide.name : t("help.directory")}
            </span>
          </button>
        )}

        <div className="hc-search-wrap">
          <Search size={15} className="hc-search-icon" aria-hidden="true" />
          <label htmlFor="hc-search-input" className="sr-only">
            {t("help.searchPlaceholder")}
          </label>
          <input
            id="hc-search-input"
            ref={searchInputRef}
            type="search"
            className="hc-search-input"
            placeholder={t("help.searchPlaceholder")}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          {query && (
            <button
              type="button"
              className="hc-search-clear"
              aria-label={t("help.clearSearch")}
              title={t("help.clearSearch")}
              onClick={() => {
                setQuery("");
                searchInputRef.current?.focus();
              }}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        <span className="hc-count" role="status">
          {t("help.toolCount", { count: filteredGuides.length })}
        </span>
      </div>

      {/* Two-column layout: fixed-width collapsible module tree + right guide detail */}
      {filteredGuides.length === 0 ? (
        <div className="empty-state hc-empty">
          <div>
            <h2>{t("help.noResults")}</h2>
            <p>{t("help.noResultsHint")}</p>
            <button
              type="button"
              className="hc-reset-btn"
              onClick={() => {
                setQuery("");
                searchInputRef.current?.focus();
              }}
            >
              {t("help.resetSearch")}
            </button>
          </div>
        </div>
      ) : (
        <div className="hc-layout">
          <aside className="hc-sidebar" aria-label={t("help.directory")}>
            {directoryTree}
          </aside>

          {activeGuide && (
            <article className="hc-detail" aria-labelledby="hc-detail-title">
              <header className="hc-detail-header">
                <div className="hc-detail-heading">
                  <span className="hc-module-badge">
                    {resolveModuleName(activeGuide.module)}
                  </span>
                  <h2 id="hc-detail-title" className="hc-detail-title">
                    {activeGuide.name}
                  </h2>
                </div>
                {(activeTool || activeGuide.toolId === "resources") && (
                  <Link
                    to={activeTool ? activeTool.path : "/resources"}
                    className="hc-launch-btn"
                  >
                    <span>{t("help.openToolNow")}</span>
                    <ArrowUpRight size={15} aria-hidden="true" />
                  </Link>
                )}
              </header>

              <ToolGuideContent guide={activeGuide} variant="page" />
            </article>
          )}
        </div>
      )}

      {/* Mobile navigation drawer reusing the same collapsible HelpDirectoryTree */}
      {mobileDrawerOpen && groupedGuides.length > 0 && (
        <SidebarDrawer
          title={t("help.directory")}
          closeLabel={t("help.closeDirectory")}
          close={() => setMobileDrawerOpen(false)}
        >
          <div className="hc-drawer-tree">{directoryTree}</div>
        </SidebarDrawer>
      )}
    </ToolPageLayout>
  );
}
