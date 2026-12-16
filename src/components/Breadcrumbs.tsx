/**
 * @file Translate route metadata into accessible navigation hierarchy.
 *
 * 将路由元数据翻译为可访问的导航层级。
 */
import "../i18n/index";
import { useCatalogTranslation } from "../i18n/useCatalogTranslation";
import { useTranslation } from "react-i18next";
import { Link, matchPath, useLocation } from "react-router-dom";
import { getCategoryPath, getToolById } from "../registry";
import {
  getRouteTool,
  getRouteCategory,
  getRouteResourceCategory,
} from "../navigation";

/**
 * Build path-based breadcrumbs with tool parents/resource roots; hide them on the home page.
 *
 * 按当前路径生成面包屑；工具页补充父分类、资源子页补充资源入口，首页隐藏。
 */
export default function Breadcrumbs() {
  const copy = useCatalogTranslation();
  const { t } = useTranslation([
    "common",
    "navigation",
    "categories",
    "resources",
    "tools",
  ]);
  const { pathname } = useLocation();
  /*
   * The library supplies its own space/category breadcrumb inside its layout.
   *
   * 资源库在自身布局中提供空间与分类面包屑。
   */
  if (
    /^\/resource(?:s)?(?:\/|$)/.test(pathname) &&
    !getRouteResourceCategory(pathname)
  )
    return null;
  if (pathname === "/") return null;
  const helpMatch =
    matchPath("/help", pathname) ?? matchPath("/help/:toolId", pathname);
  const helpTool = helpMatch?.params.toolId
    ? getToolById(helpMatch.params.toolId)
    : undefined;
  const toolMatch = matchPath("/tools/:toolId", pathname);
  const tool =
    getRouteTool(pathname) ??
    (pathname.replace(/\/$/, "") === "/prompt-skill"
      ? getToolById("prompt-skill")
      : toolMatch
        ? getToolById(toolMatch.params.toolId ?? "")
        : undefined);
  const category = getRouteCategory(pathname);
  const resourceCategory = getRouteResourceCategory(pathname);
  const label =
    (helpMatch
      ? helpTool
        ? copy.tool(helpTool.id, "name")
        : t("navigation:help")
      : undefined) ??
    (resourceCategory
      ? copy.resourceCategory(resourceCategory.id, "name")
      : undefined) ??
    (tool ? copy.tool(tool.id, "name") : undefined) ??
    (category ? copy.category(category.id, "name") : undefined) ??
    {
      "/about": t("navigation:about"),
      "/privacy": t("navigation:privacy"),
      "/help": t("navigation:help"),
      "/resources": t("navigation:resources"),
    }[pathname] ??
    t("navigation:notFound");
  return (
    <nav
      className="page-grid breadcrumbs"
      aria-label={t("navigation:breadcrumb")}
    >
      <Link to="/">{t("navigation:home")}</Link>
      <span aria-hidden="true">/</span>
      {helpMatch && helpTool && (
        <>
          <Link to="/help">{t("navigation:help")}</Link>
          <span aria-hidden="true">/</span>
        </>
      )}
      {resourceCategory && (
        <>
          <Link to="/resources">{t("navigation:resources")}</Link>
          <span aria-hidden="true">/</span>
        </>
      )}
      {tool && category && (
        <>
          <Link to={getCategoryPath(category.id)}>
            {copy.category(category.id, "name")}
          </Link>
          <span aria-hidden="true">/</span>
        </>
      )}
      <span aria-current="page">{label}</span>
    </nav>
  );
}
