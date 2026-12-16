/**
 * @file Collapsible module-grouped tree directory for the Help Center.
 * Shared by the fixed-width desktop sidebar and the mobile navigation drawer.
 *
 * 帮助中心可折叠模块树形目录组件：桌面端固定宽度侧边栏与移动端抽屉共享。
 */
import { useEffect, useId, useRef } from "react";
import { ChevronRight, FoldVertical, UnfoldVertical } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ToolGuide } from "../../data/toolGuides/types";

export interface HelpGuideGroup {
  moduleId: string;
  moduleName: string;
  guides: ToolGuide[];
}

export interface HelpDirectoryTreeProps {
  groups: readonly HelpGuideGroup[];
  activeToolId?: string;
  expandedModules: ReadonlySet<string>;
  onToggleModule: (moduleId: string) => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onSelectTool: (toolId: string) => void;
}

export function HelpDirectoryTree({
  groups,
  activeToolId,
  expandedModules,
  onToggleModule,
  onExpandAll,
  onCollapseAll,
  onSelectTool,
}: HelpDirectoryTreeProps) {
  const { t } = useTranslation("common");
  const treeId = useId();
  const activeItemRef = useRef<HTMLButtonElement | null>(null);

  const allExpanded =
    groups.length > 0 &&
    groups.every((group) => expandedModules.has(group.moduleId));
  const allCollapsed =
    groups.length > 0 &&
    groups.every((group) => !expandedModules.has(group.moduleId));

  // Smoothly scroll active item into sidebar viewport when activeToolId changes.
  useEffect(() => {
    const el = activeItemRef.current;
    if (!el || typeof el.scrollIntoView !== "function") return;
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({
      block: "nearest",
      behavior: prefersReducedMotion ? "auto" : "smooth",
    });
  }, [activeToolId]);

  return (
    <div className="hc-tree">
      <div className="hc-tree-header">
        <span className="hc-tree-title">{t("help.directory")}</span>
        <div className="hc-tree-controls">
          <button
            type="button"
            className="hc-tree-ctrl-btn"
            aria-label={t("help.expandAll")}
            title={t("help.expandAll")}
            disabled={allExpanded}
            onClick={onExpandAll}
          >
            <UnfoldVertical size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="hc-tree-ctrl-btn"
            aria-label={t("help.collapseAll")}
            title={t("help.collapseAll")}
            disabled={allCollapsed}
            onClick={onCollapseAll}
          >
            <FoldVertical size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <nav className="hc-nav" aria-label={t("help.selectTool")}>
        {groups.map((group) => {
          const isExpanded = expandedModules.has(group.moduleId);
          const panelId = `${treeId}-group-${group.moduleId}`;

          return (
            <div key={group.moduleId} className="hc-nav-group">
              <button
                type="button"
                className={`hc-tree-group-btn${isExpanded ? " is-expanded" : ""}`}
                aria-expanded={isExpanded}
                aria-controls={panelId}
                onClick={() => onToggleModule(group.moduleId)}
              >
                <ChevronRight
                  size={14}
                  className="hc-tree-chevron"
                  aria-hidden="true"
                />
                <span className="hc-tree-group-name">{group.moduleName}</span>
                <span className="hc-tree-count" aria-hidden="true">
                  {group.guides.length}
                </span>
              </button>

              <ul id={panelId} className="hc-nav-list" hidden={!isExpanded}>
                {group.guides.map((guide) => {
                  const isActive = activeToolId === guide.toolId;
                  return (
                    <li key={guide.toolId}>
                      <button
                        ref={isActive ? activeItemRef : undefined}
                        type="button"
                        className={`hc-nav-item${isActive ? " is-active" : ""}`}
                        aria-current={isActive ? "page" : undefined}
                        onClick={() => onSelectTool(guide.toolId)}
                      >
                        <span className="hc-nav-item-name">{guide.name}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
    </div>
  );
}
