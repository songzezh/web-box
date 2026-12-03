/**
 * @file Coordinate resource routes, URL filters, selection and dialogs against the shared
 * repository; presentation preferences persist separately. Legacy category routes feed
 * the same filtering pipeline.
 *
 * 协调共享仓库上的资源路由、URL 筛选、选择及对话框；展示偏好单独持久化。旧分类路由复用相同筛选流程。
 */
import {
  SidebarContainer,
  SidebarDrawerFrame,
} from "../../components/ui/Sidebar/Sidebar";
import { useEffect, useRef, useState } from "react";
import {
  Link,
  Navigate,
  useLocation,
  useNavigate,
  useSearchParams,
} from "react-router-dom";
import { useResourceTranslation } from "./useResourceTranslation";
import {
  Download,
  Upload,
  Grid2X2,
  List,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Table,
  X,
} from "lucide-react";
import {
  LIBRARY_KEY,
  commitLibrary,
  useLibrary,
  updateLibrary,
  upgradeResourceLibrary,
} from "./repository";
import { ensureTag, filterResources, now, removeResources } from "./domain";
import type { Filters } from "./domain";
import type { Resource } from "./types";
import { ResourceFilterPopover } from "./components/ResourceFilterPopover";
import { ResourceSidebar } from "./components/ResourceSidebar";
import { usePreference } from "./usePreference";
import { ResourceViews } from "./components/ResourceViews";
import { ResourceOverview } from "./components/ResourceOverview";
import { ResourceEditor } from "./components/ResourceEditor";
import { categoryPath, resourceTypes } from "./presentation";
import { ResourceManager } from "./components/ResourceManager";
import {
  ResourceExportDialog,
  ResourceImportDialog,
} from "./components/ResourceTransfer";
import { Modal } from "./components/Modal";
import { download } from "./exporter";
import "./resource.css";
/**
 * Compose filters from route, query parameters and preferences; directory routes are the sole scope source; auxiliary query conditions combine with view
 * defaults, and tags are combined. Selected operations target visible results; dialogs
 * are mounted only while requested. legacyCategory adapts old registry links.
 *
 * 目录路由是分类范围的唯一来源；辅助查询条件与视图默认值组合，标签合并。批量操作仅针对可见选中结果，对话框按需挂载；legacyCategory 适配旧注册表链接。
 */
export default function ResourceLibrary({
  legacyCategory,
}: {
  legacyCategory?: string;
}) {
  const { db, error } = useLibrary();
  const { t, i18n } = useResourceTranslation();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  // Shared transient disclosure state; reloading collapses Tags without touching URL filters.
  // 桌面和抽屉共享临时展开状态；刷新折叠 Tags，不影响 URL 标签条件。
  const [tagsExpanded, setTagsExpanded] = useState(false);
  const [params, setParams] = useSearchParams();
  const [view, setView] = usePreference("web-box:resource-view", "list");
  const [collapsed, setCollapsed] = usePreference(
    "web-box:resource-collapsed",
    false,
  );
  // Share preferences between desktop and drawer without subscribing to storage events.
  // 桌面导航与移动抽屉共享展开偏好，无需依赖存储事件同步。
  const expansion = usePreference<string[]>("web-box:resource-expanded", []);
  const [sort, setSort] = usePreference("web-box:resource-sort", "az");
  const [selected, setSelected] = useState<string[]>([]);
  const [editor, setEditor] = useState<Resource | "new">();
  const [manager, setManager] = useState<string>();
  const [transfer, setTransfer] = useState<string>();
  const [deleting, setDeleting] = useState<string[]>();
  const [message, setMessage] = useState("");
  useEffect(() => {
    void upgradeResourceLibrary().catch((error) => setMessage(String(error)));
  }, []);
  const [bulkTag, setBulkTag] = useState("");
  const [bulkCollection, setBulkCollection] = useState("");
  const [bulkCategory, setBulkCategory] = useState("");
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreNavigationFocus = useRef(false);
  // The overview/list switch replaces the trigger; restore drawer focus after route commit.
  // 概览与列表切换会替换触发按钮，在路由提交后恢复抽屉触发点焦点。
  useEffect(() => {
    if (restoreNavigationFocus.current) {
      trigger.current?.focus();
      restoreNavigationFocus.current = false;
    }
  }, [pathname]);
  const parts = pathname
    .split("/")
    .filter(Boolean)
    .map((part) => {
      try {
        return decodeURIComponent(part);
      } catch {
        return part;
      }
    });
  const section = parts[1] ?? "";
  const zh = i18n.resolvedLanguage === "zh-CN";
  const label = (v: { en: string; zh?: string }) =>
    zh ? (v.zh ?? v.en) : v.en;
  const routeSpace = section === "spaces" ? parts[2] : undefined;
  const routeCategory =
    legacyCategory ?? (section === "spaces" ? parts[3] : undefined);
  const routeTag = section === "tags" ? parts[2] : undefined;
  const isOverview = section === "" && !legacyCategory;
  /*
   * Directory scope comes only from the route. Independent attributes use query state;
   * route tags compose with explicit tags.
   * 目录范围仅来自路由；独立属性由查询状态管理，路由标签与显式标签组合。
   */
  const filters: Filters = {
    q: params.get("q") ?? "",
    space: routeSpace,
    category: routeCategory,
    tags: [
      ...new Set([
        ...(params.get("tags")?.split(",").filter(Boolean) ?? []),
        ...(routeTag ? [routeTag] : []),
      ]),
    ],
    tagMode: params.get("tagMode") ?? "and",
    type: params.get("type") ?? "",
    status: params.get("status") ?? "",
    source: params.get("source") ?? "",
    sort: params.get("sort") || sort,
  };
  const results = isOverview ? [] : filterResources(db, filters);
  /*
   * Intersect selected IDs with current results so hidden items are excluded from bulk
   * operations and selected export.
   * 选中 ID 与当前结果取交集，防止隐藏条目参与批量操作及选中导出。
   */
  const selectedVisible = selected.filter((id) =>
    results.some((r) => r.id === id),
  );
  // Active conditions include effective route/query tags once; Filter count excludes sidebar tags.
  // 生效条件仅计算一次路由/查询合并标签；Filter 计数不再包含侧栏标签。
  const auxiliaryKeys = ["type", "status", "source", "tags"];
  const active = [...params.entries()].filter(
    ([key, value]) => auxiliaryKeys.includes(key) && key !== "tags" && !!value,
  );
  if (filters.tags?.length) active.push(["tags", filters.tags.join(",")]);
  const chips = active.flatMap(([key, value]) =>
    key === "tags"
      ? value
          .split(",")
          .filter(Boolean)
          .map((id) => [key, id] as const)
      : [[key, value] as const],
  );
  const filterCount = active.filter(([key]) => key !== "tags").length;
  const resetFilters = () => {
    const next = new URLSearchParams(params);
    for (const key of [...auxiliaryKeys, "tagMode"]) next.delete(key);
    if (routeTag)
      navigate(
        { pathname: "/resource/all", search: next.toString() },
        { replace: true },
      );
    else setParams(next, { replace: true });
    setSelected([]);
  };
  // Only inspect the unfiltered scope for empty-state diagnosis, never for nonempty results.
  // 仅在结果为空时检查未筛选范围，避免正常列表重复计算目录范围。
  const scopeCount = isOverview
    ? 0
    : results.length ||
      filterResources(db, {
        space: routeSpace,
        category: routeCategory,
        tags: routeTag ? [routeTag] : [],
      }).length;
  const title = isOverview
    ? t("lib.title")
    : routeCategory
      ? categoryPath(db, routeCategory, zh)
      : routeSpace
        ? label(db.spaces.find((s) => s.id === routeSpace)?.name ?? { en: "" })
        : routeTag
          ? db.tags.find((t) => t.id === routeTag)?.name
          : t(
              "lib." +
                ({
                  manage: "manage",
                }[section] ?? "all"),
            );
  const validPath =
    section === "spaces"
      ? parts.length >= 3 && parts.length <= 4
      : section === "tags"
        ? parts.length === 3
        : ["", "all", "manage"].includes(section) && parts.length <= 2;
  const notFound =
    (!validPath && !legacyCategory) ||
    (routeSpace && !db.spaces.some((s) => s.id === routeSpace)) ||
    (routeCategory &&
      !db.categories.some(
        (c) =>
          c.id === routeCategory && (!routeSpace || c.spaceId === routeSpace),
      )) ||
    (routeTag && !db.tags.some((t) => t.id === routeTag));
  /*
   * Replace query history and clear selection when one explicit filter changes; preserve
   * unrelated parameters.
   * 单个显式筛选变化时替换查询历史并清空选择，保留其他参数。
   */
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
    setSelected([]);
  };
  /*
   * Convert synchronous operation failures into visible status; success messages do not
   * bypass repository validation.
   * 将同步操作失败转为可见状态；成功提示不会绕过仓库验证。
   */
  const run = (fn: () => void) => {
    try {
      fn();
      setMessage(t("lib.saved"));
    } catch (e) {
      setMessage(t("lib.operationFailed") + " " + String(e));
    }
  };
  /*
   * Apply visible selections to one cloned snapshot and commit once; moveCategory replaces
   * all prior category memberships.
   * 将可见选中项应用到单个克隆快照后一次提交；moveCategory 替换全部原分类归属。
   */
  const bulk = (action: string) =>
    run(() => {
      const next = structuredClone(db);
      for (const id of selectedVisible) {
        if (["active", "read-later", "archived"].includes(action)) {
          const r = next.resources.find((r) => r.id === id)!;
          r.status = action as Resource["status"];
          r.updatedAt = now();
        }
        if (action === "tags")
          for (const tagName of bulkTag.split(",").filter((x) => x.trim())) {
            const tag = ensureTag(next, tagName);
            if (
              !next.tagRelations.some(
                (x) => x.resourceId === id && x.tagId === tag.id,
              )
            )
              next.tagRelations.push({ resourceId: id, tagId: tag.id });
          }
        if (
          action === "collection" &&
          bulkCollection &&
          !next.collectionRelations.some(
            (x) => x.resourceId === id && x.collectionId === bulkCollection,
          )
        )
          next.collectionRelations.push({
            resourceId: id,
            collectionId: bulkCollection,
            order: next.collectionRelations.length,
          });
        if (action === "removeCollection" && bulkCollection)
          next.collectionRelations = next.collectionRelations.filter(
            (x) => x.resourceId !== id || x.collectionId !== bulkCollection,
          );
        if (action === "removeCategory" && bulkCategory)
          next.categoryRelations = next.categoryRelations.filter(
            (x) => x.resourceId !== id || x.categoryId !== bulkCategory,
          );
        if (action === "moveCategory" && bulkCategory)
          next.categoryRelations = next.categoryRelations.filter(
            (x) => x.resourceId !== id,
          );
        if (
          ["category", "moveCategory"].includes(action) &&
          bulkCategory &&
          !next.categoryRelations.some(
            (x) => x.resourceId === id && x.categoryId === bulkCategory,
          )
        )
          next.categoryRelations.push({
            resourceId: id,
            categoryId: bulkCategory,
            order: next.categoryRelations.length,
          });
      }
      commitLibrary(next);
    });
  const sidebarCategory = db.categories.find((c) => c.id === filters.category);
  const sidebarTarget = sidebarCategory
    ? "/resource/spaces/" +
      sidebarCategory.spaceId +
      "/" +
      encodeURIComponent(sidebarCategory.id)
    : filters.space
      ? "/resource/spaces/" + filters.space
      : pathname;
  // Route tags are folded into query state on edit, preserving the effective AND/OR set.
  // 编辑历史标签路由时将有效标签集合写入查询参数，保留原有 AND/OR 规则。
  const changeTags = (ids: string[]) => {
    if (!routeTag) {
      if (isOverview) {
        const next = new URLSearchParams(params);
        if (ids.length) next.set("tags", ids.join(","));
        else next.delete("tags");
        navigate({ pathname: "/resource/all", search: next.toString() });
        setSelected([]);
        return;
      }
      set("tags", ids.join(","));
      return;
    }
    const next = new URLSearchParams(params);
    if (ids.length) next.set("tags", ids.join(","));
    else next.delete("tags");
    navigate(
      { pathname: "/resource/all", search: next.toString() },
      { replace: true },
    );
    setSelected([]);
  };
  // Home clears URL-backed conditions and sorting, but preserves directory expansion.
  // 首页清空 URL 筛选及排序，保留目录展开状态；当前列表没有分页状态。
  const resetHome = () => {
    setSort("az");
    setSelected([]);
  };
  const nav = (mobile = false) => (
    <ResourceSidebar
      db={db}
      onHome={resetHome}
      expansion={expansion}
      tagsExpanded={tagsExpanded}
      onTagsExpandedChange={setTagsExpanded}
      selectedTags={filters.tags ?? []}
      onTagsChange={changeTags}
      tagMode={filters.tagMode ?? "and"}
      onTagModeChange={(value) => set("tagMode", value)}
      selectedTo={sidebarTarget}
      onManage={(s) => {
        setManager(s);
        if (mobile) drawer.current?.close();
      }}
      onNavigate={() => {
        setSelected([]);
        if (mobile) {
          restoreNavigationFocus.current = true;
          drawer.current?.close();
          trigger.current?.focus();
        }
      }}
    />
  );
  // Retired shortcuts reset their entire query; obsolete favorite queries are ignored.
  // 废弃快捷路由清空全部查询条件；旧收藏查询仅移除失效字段。
  if (["favorites", "recent", "read-later", "archive"].includes(section))
    return <Navigate replace to="/resource" />;
  if (params.has("favorite")) {
    const next = new URLSearchParams(params);
    next.delete("favorite");
    return <Navigate replace to={{ pathname, search: next.toString() }} />;
  }
  // Historical query directories are replaced once with a canonical tree route. Route wins
  // on conflicting links; removing obsolete parameters prevents two directory sources.
  // 历史目录查询一次替换为目录路由；冲突时路由优先，移除旧参数以避免双重目录来源。
  // Retired collection scopes are stripped before rendering; repository memberships remain intact.
  // 渲染前清理已停用的集合范围；不读取或修改仓库中的集合归属数据。
  if (
    params.has("category") ||
    params.has("space") ||
    params.has("collection") ||
    section === "collections"
  ) {
    const next = new URLSearchParams(params);
    const oldCategory = db.categories.find(
      (c) => c.id === params.get("category"),
    );
    const oldSpace = db.spaces.find((s) => s.id === params.get("space"));
    next.delete("category");
    next.delete("space");
    next.delete("collection");
    const destination =
      routeSpace || routeCategory
        ? pathname
        : oldCategory
          ? `/resource/spaces/${oldCategory.spaceId}/${encodeURIComponent(oldCategory.id)}`
          : oldSpace
            ? `/resource/spaces/${oldSpace.id}`
            : section === "collections"
              ? "/resource/all"
              : pathname;
    return (
      <Navigate
        replace
        to={{ pathname: destination, search: next.toString() }}
      />
    );
  }
  // Preserve bookmarked root searches/filters while giving the bare root a true overview.
  // 保留旧首页的查询链接；仅无列表条件的根路径展示概览，浏览器历史仍由路由维护。
  if (
    isOverview &&
    ["q", "tags", "type", "status", "source", "sort"].some((key) =>
      params.get(key)?.trim(),
    )
  )
    return (
      <Navigate
        replace
        to={{ pathname: "/resource/all", search: params.toString() }}
      />
    );
  return (
    <section
      aria-label={notFound ? t("lib.notFound") : title}
      className={
        "rl-layout sidebar-layout" + (collapsed ? " rl-collapsed" : "")
      }
    >
      <SidebarContainer hidden={collapsed}>{nav()}</SidebarContainer>
      <SidebarDrawerFrame
        ref={drawer}
        aria-label={t("lib.title")}
        onCancel={() => trigger.current?.focus()}
      >
        <button
          onClick={() => {
            drawer.current?.close();
            trigger.current?.focus();
          }}
          aria-label={t("lib.close")}
        >
          <X size={20} />
        </button>
        {nav(true)}
      </SidebarDrawerFrame>
      <div className="rl-content">
        {!isOverview && (
          <nav className="rl-breadcrumb" aria-label={t("lib.breadcrumb")}>
            <Link to="/resource" onClick={resetHome}>
              {t("lib.title")}
            </Link>
            <span> / </span>
            <span aria-current="page">
              {notFound ? t("lib.notFound") : title}
            </span>
          </nav>
        )}
        {/* Storage failures retain raw export access; dismissing a message cannot clear the repository recovery requirement.
            存储失败时保留原始数据导出入口；关闭消息不能清除仓库恢复要求。 */}
        {(error || message) && (
          <div className="rl-notice" role="status">
            {error ? t("lib.storageError") + " " + error : message}
            {error && (
              <button
                onClick={() => {
                  try {
                    download(
                      localStorage.getItem(LIBRARY_KEY) ?? "",
                      "web-box-recovery.txt",
                      "text/plain",
                    );
                  } catch (e) {
                    setMessage(String(e));
                  }
                }}
              >
                {t("lib.exportRaw")}
              </button>
            )}
            <button
              aria-label={t("lib.close")}
              onClick={() => setMessage("")}
              disabled={!!error}
            >
              <X size={16} />
            </button>
          </div>
        )}
        {section === "manage" && (
          <div className="rl-toolbar rl-management">
            {["categories", "tags", "collections"].map((s) => (
              <button key={s} onClick={() => setManager(s)}>
                {t("lib." + s)}
              </button>
            ))}
            <p>{t("lib.manageHint")}</p>
          </div>
        )}
        {isOverview ? (
          <>
            <div
              className="rl-overview-navigation"
              role="group"
              aria-label={t("lib.navigationScroll")}
            >
              <button
                className="rl-desktop-toggle"
                aria-label={t(collapsed ? "lib.expandSidebar" : "lib.collapse")}
                aria-expanded={!collapsed}
                onClick={() => setCollapsed(!collapsed)}
              >
                {collapsed ? (
                  <PanelLeftOpen size={18} />
                ) : (
                  <PanelLeftClose size={18} />
                )}
              </button>
              <button
                ref={trigger}
                className="rl-mobile-toggle"
                aria-label={t("lib.title")}
                onClick={() => drawer.current?.showModal()}
              >
                <Menu size={18} />
              </button>
            </div>
            <ResourceOverview db={db} />
          </>
        ) : (
          <>
            <div
              className="rl-toolbar rl-resource-toolbar"
              role="group"
              aria-label={t("lib.toolbar")}
            >
              <button
                className="rl-desktop-toggle"
                aria-label={t(collapsed ? "lib.expandSidebar" : "lib.collapse")}
                aria-expanded={!collapsed}
                onClick={() => setCollapsed(!collapsed)}
              >
                {collapsed ? (
                  <PanelLeftOpen size={18} />
                ) : (
                  <PanelLeftClose size={18} />
                )}
              </button>
              <button
                ref={trigger}
                className="rl-mobile-toggle"
                aria-label={t("lib.title")}
                onClick={() => drawer.current?.showModal()}
              >
                <Menu size={18} />
              </button>
              <label className="rl-search">
                <Search size={18} />
                <input
                  type="search"
                  aria-label={t("lib.search")}
                  placeholder={t("lib.search")}
                  value={filters.q}
                  onChange={(e) => set("q", e.target.value)}
                />
              </label>
              <div className="rl-toolbar-actions">
                <ResourceFilterPopover count={filterCount}>
                  <div className="rl-filter-grid">
                    <label>
                      {t("lib.type")}
                      <select
                        value={filters.type}
                        onChange={(e) => set("type", e.target.value)}
                      >
                        <option value="">{t("lib.any")}</option>
                        {resourceTypes.map((x) => (
                          <option key={x} value={x}>
                            {t("lib.type." + x)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {t("lib.status")}
                      <select
                        value={params.get("status") ?? ""}
                        onChange={(e) => set("status", e.target.value)}
                      >
                        <option value="">{t("lib.any")}</option>
                        {["active", "read-later", "archived"].map((x) => (
                          <option key={x} value={x}>
                            {t("lib.status." + x)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      {t("lib.source")}
                      <select
                        value={filters.source}
                        onChange={(e) => set("source", e.target.value)}
                      >
                        <option value="">{t("lib.any")}</option>
                        {["builtin", "imported", "custom"].map((x) => (
                          <option key={x} value={x}>
                            {t("lib.source." + x)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  {active.length > 0 && (
                    <button onClick={resetFilters}>
                      {t("lib.resetFilters")}
                    </button>
                  )}
                </ResourceFilterPopover>
                <label className="rl-sort">
                  <span className="sr-only">{t("lib.sort")}</span>
                  <select
                    value={filters.sort}
                    onChange={(e) => {
                      setSort(e.target.value);
                      set("sort", e.target.value);
                    }}
                  >
                    {[
                      "az",
                      "za",
                      "added",
                      "updated",
                      "visited",
                      "visits",
                      "manual",
                    ].map((x) => (
                      <option value={x} key={x}>
                        {t("lib.sort." + x)}
                      </option>
                    ))}
                  </select>
                </label>
                <div className="rl-view-switch" aria-label={t("lib.view")}>
                  {(
                    [
                      ["list", List],
                      ["grid", Grid2X2],
                      ["table", Table],
                    ] as const
                  ).map(([key, Icon]) => (
                    <button
                      key={key}
                      aria-label={t("lib.view." + key)}
                      aria-pressed={view === key}
                      onClick={() => setView(key)}
                    >
                      <Icon size={18} />
                    </button>
                  ))}
                </div>
                <button
                  title={t("lib.import")}
                  aria-label={t("lib.import")}
                  onClick={() => setTransfer("import")}
                >
                  <Upload size={18} aria-hidden="true" />
                  <span className="rl-toolbar-secondary-label">
                    {t("lib.import")}
                  </span>
                </button>
                <button
                  title={t("lib.export")}
                  aria-label={t("lib.export")}
                  onClick={() => setTransfer("export")}
                >
                  <Download size={18} aria-hidden="true" />
                  <span className="rl-toolbar-secondary-label">
                    {t("lib.export")}
                  </span>
                </button>
                <button
                  className="rl-primary rl-toolbar-add"
                  aria-label={t("lib.add")}
                  title={t("lib.add")}
                  onClick={() => setEditor("new")}
                >
                  <Plus size={18} aria-hidden="true" />
                  <span>{t("lib.add")}</span>
                </button>
              </div>
            </div>
            {/* Auxiliary attributes compose with the directory route; search and sorting stay independent.
            辅助属性与目录路由组合；搜索和排序保持独立，重置不会改变浏览范围。 */}
            {active.length > 0 && (
              <div className="rl-active-filters">
                {chips.map(([key, value]) => (
                  <button
                    key={`${key}:${value}`}
                    onClick={() =>
                      key === "tags"
                        ? changeTags(
                            (filters.tags ?? []).filter((id) => id !== value),
                          )
                        : set(key, "")
                    }
                  >
                    {t("lib.filter." + key, {
                      defaultValue: t("lib." + key, { defaultValue: key }),
                    })}
                    :{" "}
                    {key === "tags"
                      ? value
                          .split(",")
                          .map(
                            (id) =>
                              db.tags.find((t) => t.id === id)?.name ?? id,
                          )
                          .join(", ")
                      : t(`lib.${key}.${value}`, { defaultValue: value })}
                    <X size={12} />
                  </button>
                ))}
                <button onClick={resetFilters}>{t("lib.resetFilters")}</button>
              </div>
            )}
            <div className="rl-results-bar">
              <label className="rl-check">
                <input
                  type="checkbox"
                  checked={
                    results.length > 0 &&
                    selectedVisible.length === results.length
                  }
                  onChange={(e) =>
                    setSelected(
                      e.target.checked ? results.map((r) => r.id) : [],
                    )
                  }
                />
                {t("lib.selectAll")}
              </label>
              <small>
                {t("lib.selectedCount", { count: selectedVisible.length })}
              </small>
            </div>
            {selectedVisible.length > 0 && (
              <div className="rl-bulk">
                <div className="rl-toolbar">
                  {["read-later", "archived", "active"].map((x) => (
                    <button key={x} onClick={() => bulk(x)}>
                      {t(
                        ["active", "read-later", "archived"].includes(x)
                          ? "lib.status." + x
                          : "lib." + x,
                      )}
                    </button>
                  ))}
                  <button onClick={() => setDeleting(selectedVisible)}>
                    {t("lib.delete")}
                  </button>
                </div>
                <div className="rl-toolbar">
                  <input
                    value={bulkTag}
                    onChange={(e) => setBulkTag(e.target.value)}
                    aria-label={t("lib.tags")}
                    placeholder={t("lib.commaSeparated")}
                  />
                  <button
                    disabled={!bulkTag.trim()}
                    onClick={() => bulk("tags")}
                  >
                    {t("lib.applyTags")}
                  </button>
                  <select
                    aria-label={t("lib.collections")}
                    value={bulkCollection}
                    onChange={(e) => setBulkCollection(e.target.value)}
                  >
                    <option value="">{t("lib.collections")}</option>
                    {db.collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    disabled={!bulkCollection}
                    onClick={() => bulk("collection")}
                  >
                    {t("lib.addToCollection")}
                  </button>
                  <button
                    disabled={!bulkCollection}
                    onClick={() => bulk("removeCollection")}
                  >
                    {t("lib.removeFromCollection")}
                  </button>
                </div>
                <div className="rl-toolbar">
                  <select
                    aria-label={t("lib.categories")}
                    value={bulkCategory}
                    onChange={(e) => setBulkCategory(e.target.value)}
                  >
                    <option value="">{t("lib.categories")}</option>
                    {db.categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {categoryPath(db, c.id, zh)}
                      </option>
                    ))}
                  </select>
                  <button
                    disabled={!bulkCategory}
                    onClick={() => bulk("category")}
                  >
                    {t("lib.addToCategory")}
                  </button>
                  <button
                    disabled={!bulkCategory}
                    onClick={() => bulk("moveCategory")}
                  >
                    {t("lib.moveCategory")}
                  </button>
                  <button
                    disabled={!bulkCategory}
                    onClick={() => bulk("removeCategory")}
                  >
                    {t("lib.removeCategory")}
                  </button>
                </div>
              </div>
            )}
            {/* Distinguish invalid routes from valid empty results while sharing the same result area.
            在同一结果区域区分非法路由与有效空结果。 */}
            {!notFound && results.length > 0 ? (
              <ResourceViews
                db={db}
                resources={results}
                view={view}
                selected={selectedVisible}
                onSelect={setSelected}
                edit={setEditor}
                remove={setDeleting}
                report={setMessage}
                categoryId={filters.category}
                sort={filters.sort}
                onSort={(value) => {
                  setSort(value);
                  set("sort", value);
                }}
              />
            ) : (
              <div className="rl-empty">
                <h2>
                  {t(
                    notFound
                      ? "lib.notFound"
                      : scopeCount === 0
                        ? "lib.emptyDirectory"
                        : "lib.noMatchingResources",
                  )}
                </h2>
                {!notFound && scopeCount > 0 && (
                  <>
                    <p>{t("lib.noMatchingHint")}</p>
                    {!!filters.q && (
                      <button onClick={() => set("q", "")}>
                        {t("lib.clearSearch")}
                      </button>
                    )}
                    {active.length > 0 && (
                      <button onClick={resetFilters}>
                        {t("lib.resetFilters")}
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>
      {/* Dialogs are conditional children; closing unmounts them and triggers native-modal cleanup.
          对话框按条件挂载；关闭会卸载并触发原生模态清理。 */}
      {editor && (
        <ResourceEditor
          db={db}
          resource={editor === "new" ? undefined : editor}
          close={() => setEditor(undefined)}
        />
      )}
      {manager && (
        <ResourceManager
          db={db}
          initial={manager}
          close={() => setManager(undefined)}
        />
      )}
      {transfer === "import" && (
        <ResourceImportDialog db={db} close={() => setTransfer(undefined)} />
      )}
      {transfer === "export" && (
        <ResourceExportDialog
          db={db}
          current={results}
          selected={selectedVisible}
          close={() => setTransfer(undefined)}
        />
      )}
      {deleting && (
        <Modal title={t("lib.delete")} close={() => setDeleting(undefined)}>
          <div className="rl-form">
            <p>{t("lib.confirmDelete", { count: deleting.length })}</p>
            <footer>
              <button onClick={() => setDeleting(undefined)}>
                {t("lib.cancel")}
              </button>
              <button
                className="rl-primary"
                onClick={() =>
                  run(() => {
                    updateLibrary((next) => removeResources(next, deleting));
                    setDeleting(undefined);
                    setSelected([]);
                  })
                }
              >
                {t("lib.confirm")}
              </button>
            </footer>
          </div>
        </Modal>
      )}
    </section>
  );
}
