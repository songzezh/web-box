/**
 * @file Global Help Center page (/help and /help/:toolId, plus ?tool=xxx).
 * Content-First two-column layout: compact search bar, module-grouped left directory
 * (collapsible dropdown on mobile), and structured right guide viewer with direct tool launch.
 *
 * 全局帮助中心页面：内容优先双栏布局（紧凑搜索栏 + 左侧按模块分组目录树 + 右侧指南正文），
 * 移动端目录自动折叠为顶部下拉选择器。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";
import { ArrowUpRight, Search, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ToolPageLayout } from "../components/Tools";
import { ToolGuideContent } from "../components/help";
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
  const { t, i18n } = useTranslation("common");
  const copy = useCatalogTranslation();
  const { toolId: routeToolId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [query, setQuery] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);

  const allGuides = useMemo(
    () => getToolGuides(i18n.resolvedLanguage),
    [i18n.resolvedLanguage],
  );

  const normalizedQuery = query.trim().toLowerCase();

  const filteredGuides = useMemo(
    () =>
      allGuides.filter((guide) =>
        matchesGuideQuery(
          guide,
          copy.category(guide.module, "name"),
          normalizedQuery,
        ),
      ),
    [allGuides, copy, normalizedQuery],
  );

  const groupedGuides = useMemo(() => {
    const groups: {
      moduleId: string;
      moduleName: string;
      guides: ToolGuide[];
    }[] = [];

    for (const category of categories) {
      const items = filteredGuides.filter((g) => g.module === category.id);
      if (items.length > 0) {
        groups.push({
          moduleId: category.id,
          moduleName: copy.category(category.id, "name"),
          guides: items,
        });
      }
    }
    return groups;
  }, [filteredGuides, copy]);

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

  // Normalize ?tool=xxx query param into canonical /help/:toolId
  useEffect(() => {
    const queryTool = searchParams.get("tool");
    if (!routeToolId && queryTool) {
      const resolved = getToolById(queryTool)?.id ?? queryTool;
      navigate(`/help/${encodeURIComponent(resolved)}`, { replace: true });
    }
  }, [routeToolId, searchParams, navigate]);

  const handleSelectTool = (nextToolId: string) => {
    navigate(`/help/${encodeURIComponent(nextToolId)}`);
  };

  return (
    <ToolPageLayout
      title={t("help.title")}
      description={t("help.description")}
      className="hc-page"
    >
      {/* Compact single-row search & status toolbar (Content-First) */}
      <div className="hc-toolbar">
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

      {/* Mobile collapsible directory selector */}
      {groupedGuides.length > 0 && activeGuide && (
        <div className="hc-mobile-selector">
          <label htmlFor="hc-mobile-select" className="hc-mobile-label">
            {t("help.selectTool")}
          </label>
          <select
            id="hc-mobile-select"
            className="hc-mobile-select"
            value={activeGuide.toolId}
            onChange={(event) => handleSelectTool(event.target.value)}
          >
            {groupedGuides.map((group) => (
              <optgroup key={group.moduleId} label={group.moduleName}>
                {group.guides.map((guide) => (
                  <option key={guide.toolId} value={guide.toolId}>
                    {guide.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      )}

      {/* Two-column layout: left module-grouped directory + right guide detail */}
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
          <aside className="hc-sidebar" aria-label={t("help.selectTool")}>
            <nav className="hc-nav">
              {groupedGuides.map((group) => (
                <div key={group.moduleId} className="hc-nav-group">
                  <h2 className="hc-nav-group-title">{group.moduleName}</h2>
                  <ul className="hc-nav-list">
                    {group.guides.map((guide) => {
                      const isActive = activeGuide?.toolId === guide.toolId;
                      return (
                        <li key={guide.toolId}>
                          <button
                            type="button"
                            className={`hc-nav-item${isActive ? " is-active" : ""}`}
                            aria-current={isActive ? "page" : undefined}
                            onClick={() => handleSelectTool(guide.toolId)}
                          >
                            <span className="hc-nav-item-name">
                              {guide.name}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>

          {activeGuide && (
            <article className="hc-detail" aria-labelledby="hc-detail-title">
              <header className="hc-detail-header">
                <div className="hc-detail-heading">
                  <span className="hc-module-badge">
                    {copy.category(activeGuide.module, "name")}
                  </span>
                  <h2 id="hc-detail-title" className="hc-detail-title">
                    {activeGuide.name}
                  </h2>
                </div>
                {activeTool && (
                  <Link to={activeTool.path} className="hc-launch-btn">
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
    </ToolPageLayout>
  );
}
