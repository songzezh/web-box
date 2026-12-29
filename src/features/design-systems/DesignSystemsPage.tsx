import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  Copy,
  ExternalLink,
  EyeOff,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { ToolHelpButton } from "../../components/help";
import { designSystemsCatalog } from "../../data/designSystems";
import type {
  DesignSystemFilterState,
  DesignSystemItem,
  DesignSystemPlatform,
  DesignSystemSortBy,
} from "../../types/designSystems";
import {
  computeFacetCounts,
  DEFAULT_DESIGN_SYSTEM_FILTERS,
  filterDesignSystems,
  formatDesignSystemMarkdown,
  hasActiveFilters,
  PLATFORM_LABELS,
  POSITIVE_FEATURES,
  RISK_FEATURES,
  toggleArrayValue,
} from "../../utils/designSystems/filterCatalog";
import { FilterDropdown } from "./components/FilterDropdown";
import { PlatformIcon } from "./components/PlatformIcons";
import "./design-systems.css";

export default function DesignSystemsPage() {
  const { i18n } = useTranslation();
  const isZh = i18n.language === "zh-CN";

  const [filters, setFilters] = useState<DesignSystemFilterState>(
    DEFAULT_DESIGN_SYSTEM_FILTERS,
  );

  const facets = useMemo(
    () => computeFacetCounts(designSystemsCatalog),
    [],
  );

  const results = useMemo(
    () => filterDesignSystems(designSystemsCatalog, filters),
    [filters],
  );

  const active = hasActiveFilters(filters);

  const handleTogglePlatform = (platform: DesignSystemPlatform) => {
    setFilters((prev) => ({
      ...prev,
      platforms: toggleArrayValue(prev.platforms, platform),
    }));
  };

  const handleToggleTech = (tech: string) => {
    setFilters((prev) => ({
      ...prev,
      tech: toggleArrayValue(prev.tech, tech),
    }));
  };

  const handleToggleFeature = (feature: string) => {
    setFilters((prev) => ({
      ...prev,
      features: toggleArrayValue(prev.features, feature),
    }));
  };

  const handleReset = () => {
    setFilters((prev) => ({
      ...DEFAULT_DESIGN_SYSTEM_FILTERS,
      sortBy: prev.sortBy,
    }));
  };

  const handleCopyMarkdown = async (item: DesignSystemItem) => {
    const text = formatDesignSystemMarkdown(item);
    try {
      await navigator.clipboard.writeText(text);
      toast.success(
        isZh
          ? `已复制 ${item.name} Markdown 参考`
          : `Copied Markdown reference for ${item.name}`,
      );
    } catch {
      toast.error(isZh ? "复制失败，请手动复制" : "Failed to copy reference");
    }
  };

  return (
    <div className="ds-page">
      {/* Compact single-line toolbar (<= 44px) */}
      <div className="ds-toolbar" role="region" aria-label={isZh ? "筛选与排序" : "Filter and sort"}>
        <div className="ds-toolbar-left">
          <div className="ds-search-wrap">
            <Search size={13} className="ds-search-icon" aria-hidden="true" />
            <input
              type="text"
              className="ds-search-input"
              value={filters.query}
              onChange={(e) =>
                setFilters((prev) => ({ ...prev, query: e.target.value }))
              }
              placeholder={
                isZh
                  ? "搜索名称、组织、技术栈..."
                  : "Search name, org, tech..."
              }
              aria-label={isZh ? "搜索设计系统" : "Search design systems"}
            />
            {filters.query && (
              <button
                type="button"
                className="ds-search-clear"
                aria-label={isZh ? "清除搜索" : "Clear search"}
                onClick={() => setFilters((prev) => ({ ...prev, query: "" }))}
              >
                <X size={12} aria-hidden="true" />
              </button>
            )}
          </div>

          <FilterDropdown
            label="Platform"
            options={facets.platforms}
            selected={filters.platforms}
            formatLabel={(p) => PLATFORM_LABELS[p]}
            onToggle={handleTogglePlatform}
          />

          <FilterDropdown
            label="Tech"
            options={facets.tech}
            selected={filters.tech}
            onToggle={handleToggleTech}
          />

          <FilterDropdown
            label="Features"
            options={facets.features}
            selected={filters.features}
            onToggle={handleToggleFeature}
          />

          <button
            type="button"
            className="ds-toggle-btn"
            data-active={filters.hideUnmaintained ? "true" : "false"}
            aria-pressed={filters.hideUnmaintained}
            onClick={() =>
              setFilters((prev) => ({
                ...prev,
                hideUnmaintained: !prev.hideUnmaintained,
              }))
            }
          >
            <EyeOff size={13} aria-hidden="true" />
            <span>{isZh ? "隐藏已停更" : "Hide unmaintained"}</span>
          </button>
        </div>

        <div className="ds-toolbar-right">
          <select
            className="ds-sort-select"
            value={filters.sortBy}
            aria-label={isZh ? "排序方式" : "Sort by"}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                sortBy: e.target.value as DesignSystemSortBy,
              }))
            }
          >
            <option value="component-count">
              {isZh ? "按组件数" : "Components"}
            </option>
            <option value="date">
              {isZh ? "按更新时间" : "Updated date"}
            </option>
            <option value="name">{isZh ? "按名称 A-Z" : "Name A–Z"}</option>
          </select>

          <span className="ds-count">
            {results.length} / {designSystemsCatalog.length}
          </span>

          <button
            type="button"
            className="ds-reset-btn"
            disabled={!active}
            onClick={handleReset}
          >
            <RotateCcw size={12} aria-hidden="true" />
            <span>{isZh ? "重置筛选" : "Reset"}</span>
          </button>

          <ToolHelpButton toolId="design-systems" />
        </div>
      </div>

      {/* Active filter chips */}
      {active && (
        <div className="ds-chips-bar" aria-label={isZh ? "已选筛选条件" : "Active filters"}>
          {filters.query.trim() && (
            <button
              type="button"
              className="ds-chip"
              onClick={() => setFilters((prev) => ({ ...prev, query: "" }))}
            >
              <span>“{filters.query.trim()}”</span>
              <X size={11} aria-hidden="true" />
            </button>
          )}
          {filters.platforms.map((p) => (
            <button
              key={`p-${p}`}
              type="button"
              className="ds-chip"
              onClick={() => handleTogglePlatform(p)}
            >
              <span>Platform: {PLATFORM_LABELS[p]}</span>
              <X size={11} aria-hidden="true" />
            </button>
          ))}
          {filters.tech.map((t) => (
            <button
              key={`t-${t}`}
              type="button"
              className="ds-chip"
              onClick={() => handleToggleTech(t)}
            >
              <span>Tech: {t}</span>
              <X size={11} aria-hidden="true" />
            </button>
          ))}
          {filters.features.map((f) => (
            <button
              key={`f-${f}`}
              type="button"
              className="ds-chip"
              onClick={() => handleToggleFeature(f)}
            >
              <span>{f}</span>
              <X size={11} aria-hidden="true" />
            </button>
          ))}
          {filters.hideUnmaintained && (
            <button
              type="button"
              className="ds-chip"
              onClick={() =>
                setFilters((prev) => ({ ...prev, hideUnmaintained: false }))
              }
            >
              <span>{isZh ? "已隐藏停更" : "Unmaintained hidden"}</span>
              <X size={11} aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Card Grid */}
      <div className="ds-grid-wrap">
        {results.length === 0 ? (
          <div className="ds-empty">
            <p>
              {isZh
                ? "没有匹配当前筛选条件的设计系统。"
                : "No design systems match the current filters."}
            </p>
            <button type="button" className="ds-empty-btn" onClick={handleReset}>
              {isZh ? "清空全部筛选" : "Clear all filters"}
            </button>
          </div>
        ) : (
          <div className="ds-grid">
            {results.map((item) => (
              <article key={item.id} className="ds-card">
                <div className="ds-card-head">
                  <div className="ds-card-title-group">
                    <a
                      href={item.links.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ds-card-title"
                    >
                      <span>{item.name}</span>
                      <ExternalLink size={12} aria-hidden="true" />
                    </a>
                    {item.organization && (
                      <p className="ds-card-org">{item.organization}</p>
                    )}
                  </div>

                  <div className="ds-card-meta-right">
                    <span className="ds-comp-badge">
                      {isZh
                        ? `${item.componentCount} 组件`
                        : `${item.componentCount} comps`}
                    </span>
                    {item.platforms.length > 0 && (
                      <div className="ds-platform-links">
                        {item.platforms.map((platform) => {
                          const url = item.links[platform];
                          if (!url) return null;
                          const label = `${item.name} on ${PLATFORM_LABELS[platform]}`;
                          return (
                            <a
                              key={platform}
                              href={url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="ds-platform-link"
                              title={label}
                              aria-label={label}
                            >
                              <PlatformIcon platform={platform} size={14} />
                            </a>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>

                {(item.tech.length > 0 || item.features.length > 0) && (
                  <div className="ds-card-tags">
                    {item.tech.length > 0 && (
                      <div className="ds-tag-row">
                        {item.tech.map((tech) => {
                          const selected = filters.tech.includes(tech);
                          return (
                            <button
                              key={tech}
                              type="button"
                              className="ds-tag"
                              data-selected={selected ? "true" : "false"}
                              onClick={() => handleToggleTech(tech)}
                            >
                              {tech}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {item.features.length > 0 && (
                      <div className="ds-tag-row">
                        {item.features.map((feature) => {
                          const selected = filters.features.includes(feature);
                          const isRisk = RISK_FEATURES.has(feature);
                          const isPositive = POSITIVE_FEATURES.has(feature);
                          const cls = isRisk
                            ? "ds-tag ds-tag-risk"
                            : isPositive
                              ? "ds-tag ds-tag-positive"
                              : "ds-tag";
                          return (
                            <button
                              key={feature}
                              type="button"
                              className={cls}
                              data-selected={selected ? "true" : "false"}
                              onClick={() => handleToggleFeature(feature)}
                            >
                              {feature}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div className="ds-card-foot">
                  <span className="ds-card-date">{item.updatedAt || "—"}</span>
                  <button
                    type="button"
                    className="ds-copy-btn"
                    onClick={() => handleCopyMarkdown(item)}
                    aria-label={
                      isZh
                        ? `复制 ${item.name} Markdown 参考`
                        : `Copy Markdown reference for ${item.name}`
                    }
                  >
                    <Copy size={12} aria-hidden="true" />
                    <span>{isZh ? "复制参考" : "Markdown"}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
