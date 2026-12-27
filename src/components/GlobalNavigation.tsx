/**
 * @file Shared desktop/mobile navigation driven by canonical route matching and the
 * central tool registry.
 *
 * 规范路由匹配与中心注册表驱动的桌面与移动端共享导航：
 * 桌面端点击模块展开悬浮工具菜单，移动端渲染为手风琴分组。
 */
import { useEffect, useRef, useState } from "react";
import { ArrowRight, ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link, matchPath, useLocation } from "react-router-dom";
import "../i18n/index";
import { useCatalogTranslation } from "../i18n/useCatalogTranslation";
import {
  getActiveNavigationPath,
  getRouteCategory,
  getRouteTool,
  navigationItems,
} from "../navigation";
import {
  getCategoryById,
  getToolById,
  getToolsByCategory,
} from "../registry";
import { toolIcons } from "./toolIcons";

const TWO_COLUMN_THRESHOLD = 5;
const SINGLE_COL_PANEL_WIDTH = 320;
const TWO_COL_PANEL_WIDTH = 560;
const VIEWPORT_EDGE_MARGIN = 16;

interface DesktopMenuState {
  categoryId: string;
  pathname: string;
  alignEnd: boolean;
}

/**
 * Path- and registry-driven navigation:
 * - Expandable categories (with registered tools) open a floating tool dropdown on
 *   desktop or an accordion group on mobile, with a lightweight link to the module
 *   overview page.
 * - Single-page entries (Home, Resources, or categories without tools) navigate directly.
 *
 * 受路径与注册表驱动的共享导航：
 * 包含子工具的模块在桌面端点击展开悬浮工具面板、在移动端展开手风琴分组，并保留模块总览入口；
 * 独立单页入口或暂无子工具的模块保持直接跳转。
 */
export default function GlobalNavigation({
  className,
  id,
  variant,
  onNavigate,
  onBlur,
  items,
  label,
}: {
  items?: { label: string; path: string }[];
  label?: string;
  className: string;
  id?: string;
  variant?: "desktop" | "mobile";
  onNavigate?: () => void;
  onBlur?: React.FocusEventHandler<HTMLElement>;
}) {
  const { t } = useTranslation([
    "common",
    "navigation",
    "categories",
    "resources",
    "tools",
  ]);
  const copy = useCatalogTranslation();
  const { pathname } = useLocation();
  const resolvedVariant =
    variant ?? (className.includes("mobile-nav") ? "mobile" : "desktop");
  const activePath = getActiveNavigationPath(pathname);
  const activeCategory = getRouteCategory(pathname);
  const activeTool =
    getRouteTool(pathname) ??
    (pathname.startsWith("/tools/")
      ? getToolById(pathname.split("/")[2] ?? "")
      : undefined);
  const isToolRoute =
    pathname.startsWith("/tools/") || Boolean(getRouteTool(pathname));

  const navRef = useRef<HTMLElement>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  /*
   * Tie desktop dropdown state to pathname so route transitions automatically close it
   * without triggering an effect-based state reset.
   * 将桌面端展开态与 pathname 绑定，路由切换时自动收起且避免副作用重设状态。
   */
  const [desktopMenu, setDesktopMenu] = useState<DesktopMenuState | null>(null);
  const openDesktopCategoryId =
    desktopMenu && desktopMenu.pathname === pathname
      ? desktopMenu.categoryId
      : null;

  /*
   * Default mobile accordion to the active route's module while allowing manual toggles.
   * 移动端手风琴默认展开当前路由所属模块，并支持用户手动展开/收起。
   */
  const [mobileAccordion, setMobileAccordion] = useState<{
    categoryId: string | null;
    pathname: string;
  }>(() => ({
    categoryId: activeCategory?.id ?? null,
    pathname,
  }));
  const openMobileCategoryId =
    mobileAccordion.pathname === pathname
      ? mobileAccordion.categoryId
      : (activeCategory?.id ?? null);

  /*
   * Listen for Escape and outside clicks only while a desktop dropdown panel is open.
   * 仅在桌面端下拉面板展开时监听 Escape 与外部点击，收起或卸载时立即清理。
   */
  useEffect(() => {
    if (resolvedVariant !== "desktop" || !openDesktopCategoryId) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        const trigger = triggerRefs.current[openDesktopCategoryId];
        setDesktopMenu(null);
        trigger?.focus();
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !navRef.current?.contains(event.target)
      ) {
        setDesktopMenu(null);
      }
    };

    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [resolvedVariant, openDesktopCategoryId]);

  function toggleDesktopCategory(
    categoryId: string,
    toolCount: number,
    index: number,
    total: number,
    triggerEl: HTMLButtonElement | null,
  ) {
    if (openDesktopCategoryId === categoryId) {
      setDesktopMenu(null);
      return;
    }

    const defaultAlignEnd = index >= Math.floor(total / 2);
    let alignEnd = defaultAlignEnd;
    if (triggerEl && typeof window !== "undefined" && window.innerWidth > 0) {
      const rect = triggerEl.getBoundingClientRect();
      const estimatedWidth =
        toolCount >= TWO_COLUMN_THRESHOLD
          ? TWO_COL_PANEL_WIDTH
          : SINGLE_COL_PANEL_WIDTH;
      if (rect.width > 0 || rect.left > 0) {
        const overflowsRight =
          rect.left + estimatedWidth > window.innerWidth - VIEWPORT_EDGE_MARGIN;
        const overflowsLeftIfEnd =
          rect.right - estimatedWidth < VIEWPORT_EDGE_MARGIN;
        if (overflowsRight && !overflowsLeftIfEnd) {
          alignEnd = true;
        } else if (!overflowsRight) {
          alignEnd = defaultAlignEnd && !overflowsLeftIfEnd;
        }
      }
    }

    setDesktopMenu({ categoryId, pathname, alignEnd });
  }

  function handleDesktopTriggerKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    categoryId: string,
    toolCount: number,
    index: number,
    total: number,
  ) {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (openDesktopCategoryId !== categoryId) {
        toggleDesktopCategory(
          categoryId,
          toolCount,
          index,
          total,
          event.currentTarget,
        );
      }
      requestAnimationFrame(() => {
        const panel = document.getElementById(`nav-menu-${categoryId}`);
        const firstLink = panel?.querySelector<HTMLAnchorElement>("a");
        firstLink?.focus();
      });
    }
  }

  function handleToolSelect() {
    setDesktopMenu(null);
    onNavigate?.();
  }

  if (items) {
    return (
      <nav
        ref={navRef}
        id={id}
        className={className}
        aria-label={label ?? t("navigation:main")}
        onBlur={onBlur}
      >
        {items.map((item) => {
          const active = !!matchPath(item.path, pathname);
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={onNavigate}
              className={active ? "active" : undefined}
              aria-current={active ? "page" : undefined}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>
    );
  }

  const entries = navigationItems;

  return (
    <nav
      ref={navRef}
      id={id}
      className={className}
      aria-label={label ?? t("navigation:main")}
      onBlur={onBlur}
    >
      {entries.map((item, index) => {
        const active = item.path === activePath;
        const isSpecialSinglePage =
          item.path === "/" || item.path === "/resources";
        const category = isSpecialSinglePage
          ? undefined
          : getCategoryById(item.path.slice(1));
        const categoryTools = category ? getToolsByCategory(category.id) : [];
        const hasDropdown = Boolean(category && categoryTools.length > 0);
        const itemLabel =
          item.path === "/"
            ? t("navigation:home")
            : item.path === "/resources"
              ? t("navigation:resources")
              : copy.category(item.path.slice(1), "shortName");

        if (!hasDropdown || !category) {
          return (
            <Link
              key={item.path}
              to={item.path}
              onClick={handleToolSelect}
              className={active ? "nav-item active" : "nav-item"}
              aria-current={
                active
                  ? pathname.startsWith("/resources/")
                    ? "location"
                    : "page"
                  : undefined
              }
            >
              {itemLabel}
            </Link>
          );
        }

        const categoryFullName = copy.category(category.id, "name");
        const isCategoryOverview = active && !isToolRoute;

        if (resolvedVariant === "mobile") {
          const isExpanded = openMobileCategoryId === category.id;
          const panelId = `mobile-nav-group-${category.id}`;
          return (
            <div key={item.path} className="mobile-nav-group">
              <button
                type="button"
                className={
                  active
                    ? "mobile-nav-group-trigger active"
                    : "mobile-nav-group-trigger"
                }
                aria-expanded={isExpanded}
                aria-controls={panelId}
                aria-current={
                  active ? (isToolRoute ? "location" : "page") : undefined
                }
                onClick={() =>
                  setMobileAccordion({
                    categoryId: isExpanded ? null : category.id,
                    pathname,
                  })
                }
              >
                <span className="mobile-nav-group-title">{itemLabel}</span>
                <span className="mobile-nav-group-meta">
                  <span className="mobile-nav-group-count">
                    {t("navigation:toolsCount", {
                      count: categoryTools.length,
                    })}
                  </span>
                  <ChevronDown
                    size={16}
                    strokeWidth={1.75}
                    aria-hidden="true"
                    className={
                      isExpanded
                        ? "nav-chevron nav-chevron--open"
                        : "nav-chevron"
                    }
                  />
                </span>
              </button>
              {isExpanded && (
                <div
                  id={panelId}
                  className="mobile-nav-group-panel"
                  role="region"
                  aria-label={t("navigation:moduleMenuLabel", {
                    name: categoryFullName,
                  })}
                >
                  {categoryTools.map((tool) => {
                    const ToolIconComponent = toolIcons[tool.icon];
                    const isCurrentTool = activeTool?.id === tool.id;
                    return (
                      <Link
                        key={tool.id}
                        to={tool.path}
                        onClick={handleToolSelect}
                        className={
                          isCurrentTool
                            ? "mobile-nav-tool-link active"
                            : "mobile-nav-tool-link"
                        }
                        aria-current={isCurrentTool ? "page" : undefined}
                      >
                        <ToolIconComponent
                          size={16}
                          strokeWidth={1.75}
                          aria-hidden="true"
                          className="nav-tool-icon"
                        />
                        <span className="mobile-nav-tool-name">
                          {copy.tool(tool.id, "name")}
                        </span>
                        {tool.status === "coming-soon" && (
                          <span className="nav-tool-badge">
                            {t("common:comingSoon")}
                          </span>
                        )}
                      </Link>
                    );
                  })}
                  <Link
                    to={item.path}
                    onClick={handleToolSelect}
                    className={
                      isCategoryOverview
                        ? "mobile-nav-overview-link active"
                        : "mobile-nav-overview-link"
                    }
                    aria-current={isCategoryOverview ? "page" : undefined}
                  >
                    <span>
                      {t("navigation:viewModuleOverview", {
                        name: categoryFullName,
                      })}
                    </span>
                    <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              )}
            </div>
          );
        }

        const isOpen = openDesktopCategoryId === category.id;
        const panelId = `nav-menu-${category.id}`;
        const useTwoColumns = categoryTools.length >= TWO_COLUMN_THRESHOLD;
        const alignEnd =
          isOpen && desktopMenu ? desktopMenu.alignEnd : index >= Math.floor(entries.length / 2);

        return (
          <div key={item.path} className="nav-dropdown">
            <button
              ref={(el) => {
                triggerRefs.current[category.id] = el;
              }}
              type="button"
              className={[
                "nav-item",
                "nav-trigger",
                active ? "active" : "",
                isOpen ? "open" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              aria-expanded={isOpen}
              aria-haspopup="menu"
              aria-controls={panelId}
              aria-current={
                active ? (isToolRoute ? "location" : "page") : undefined
              }
              onClick={(event) =>
                toggleDesktopCategory(
                  category.id,
                  categoryTools.length,
                  index,
                  entries.length,
                  event.currentTarget,
                )
              }
              onKeyDown={(event) =>
                handleDesktopTriggerKeyDown(
                  event,
                  category.id,
                  categoryTools.length,
                  index,
                  entries.length,
                )
              }
            >
              <span>{itemLabel}</span>
              <ChevronDown
                size={14}
                strokeWidth={1.75}
                aria-hidden="true"
                className={
                  isOpen ? "nav-chevron nav-chevron--open" : "nav-chevron"
                }
              />
            </button>
            {isOpen && (
              <div
                id={panelId}
                role="menu"
                aria-label={t("navigation:moduleMenuLabel", {
                  name: categoryFullName,
                })}
                className={[
                  "nav-dropdown-panel",
                  useTwoColumns ? "nav-dropdown-panel--wide" : "",
                  alignEnd ? "nav-dropdown-panel--end" : "",
                ]
                  .filter(Boolean)
                  .join(" ")}
              >
                <div
                  className={
                    useTwoColumns
                      ? "nav-dropdown-list nav-dropdown-list--two-col"
                      : "nav-dropdown-list"
                  }
                >
                  {categoryTools.map((tool) => {
                    const ToolIconComponent = toolIcons[tool.icon];
                    const isCurrentTool = activeTool?.id === tool.id;
                    return (
                      <Link
                        key={tool.id}
                        to={tool.path}
                        role="menuitem"
                        onClick={handleToolSelect}
                        className={
                          isCurrentTool
                            ? "nav-dropdown-item active"
                            : "nav-dropdown-item"
                        }
                        aria-current={isCurrentTool ? "page" : undefined}
                      >
                        <span className="nav-dropdown-item-icon">
                          <ToolIconComponent
                            size={16}
                            strokeWidth={1.75}
                            aria-hidden="true"
                          />
                        </span>
                        <span className="nav-dropdown-item-body">
                          <span className="nav-dropdown-item-title-row">
                            <span className="nav-dropdown-item-title">
                              {copy.tool(tool.id, "name")}
                            </span>
                            {tool.status === "coming-soon" && (
                              <span className="nav-tool-badge">
                                {t("common:comingSoon")}
                              </span>
                            )}
                          </span>
                          <span className="nav-dropdown-item-desc">
                            {copy.tool(tool.id, "description")}
                          </span>
                        </span>
                      </Link>
                    );
                  })}
                </div>
                <div className="nav-dropdown-footer">
                  <Link
                    to={item.path}
                    role="menuitem"
                    onClick={handleToolSelect}
                    className={
                      isCategoryOverview
                        ? "nav-dropdown-overview active"
                        : "nav-dropdown-overview"
                    }
                    aria-current={isCategoryOverview ? "page" : undefined}
                  >
                    <span>
                      {t("navigation:viewModuleOverview", {
                        name: categoryFullName,
                      })}
                    </span>
                    <ArrowRight size={14} strokeWidth={1.75} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );
}
