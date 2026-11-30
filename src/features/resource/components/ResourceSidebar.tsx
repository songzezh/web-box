/**
 * @file Render resource-system views, localized space/category trees, collections and
 * popular tags; expansion preferences persist independently of navigation.
 *
 * 渲染资源系统视图、本地化空间分类树、集合和常用标签；展开偏好独立于导航持久化。
 */
import { useEffect, useEffectEvent, useId, useRef, type ReactNode } from "react";
import { usePreference } from "../usePreference";
import { NavLink, useLocation } from "react-router-dom";
import {
  Archive,
  FoldVertical,
  LocateFixed,
  Bookmark,
  File,
  FolderOpen,
  Clock,
  Folder,
  Library as LibraryIcon,
  Settings,
  Star,
  ChevronRight,
} from "lucide-react";
import { useResourceTranslation } from "../useResourceTranslation";
import type { Library, LocalizedText } from "../types";
import { filterResources } from "../domain";
/**
 * Render links/counts from db and persistent expansion state. onNavigate optionally lets
 * the parent close the drawer; onManage opens the requested organization dialog. Counts
 * include category descendants.
 *
 * 根据 db 和持久化展开状态渲染链接及计数。可选 onNavigate 供父级关闭抽屉，onManage 打开指定管理对话框；分类计数包含后代。
 */
export function ResourceSidebar({
  db,
  onNavigate,
  onManage,
  selectedTo,
  expansion,
  tagsExpanded,
  onTagsExpandedChange,
  selectedTags,
  onTagsChange,
  tagMode,
  onTagModeChange,
}: {
  tagsExpanded: boolean;
  onTagsExpandedChange: (expanded: boolean) => void;
  selectedTags: string[];
  onTagsChange: (ids: string[]) => void;
  tagMode: string;
  onTagModeChange: (mode: string) => void;
  expansion?: [string[], (value: string[]) => void];
  selectedTo?: string;
  db: Library;
  onNavigate?: () => void;
  onManage: (section: string) => void;
}) {
  const { t, i18n } = useResourceTranslation();
  const tagsContentId = useId();
  const localExpansion = usePreference<string[]>(
    "web-box:resource-expanded",
    [],
  );
  const [expanded, setExpanded] = expansion ?? localExpansion;
  const { pathname, search } = useLocation();
  const target = selectedTo ?? pathname;
  const viewport = useRef<HTMLDivElement>(null);
  const revealTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scrollTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const validIds = new Set([...db.spaces, ...db.categories].map((node) => node.id));

  const pendingReveal = useRef(false);
  const scrollTarget = () => {
    const container = viewport.current;
    const node = [...(container?.querySelectorAll<HTMLAnchorElement>("a") ?? [])]
      .find((a) => a.getAttribute("href")?.split("?")[0] === target);
    if (!container || !node || node.closest("[inert]")) return;
    if (container.clientHeight === 0) { pendingReveal.current = true; return; }
    pendingReveal.current = false;
    const bounds = container.getBoundingClientRect();
    const rect = node.getBoundingClientRect();
    const delta = rect.top < bounds.top + 8 ? rect.top - bounds.top - 8
      : rect.bottom > bounds.bottom - 8 ? rect.bottom - bounds.bottom + 8 : 0;
    if (delta) container.scrollBy({ top: delta, behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  };
  const revealVisible = useEffectEvent(scrollTarget);
  useEffect(() => {
    const container = viewport.current;
    if (!container || typeof ResizeObserver === "undefined") return;
    // Hidden drawers defer route reveal until they actually have a visible viewport.
    // 隐藏抽屉延迟定位，待视口真正可见后再滚动。
    const observer = new ResizeObserver(() => {
      if (pendingReveal.current && container.clientHeight > 0) revealVisible();
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, []);
  // Only scroll this viewport after expansion settles; never scroll page ancestors.
  // 展开完成后仅滚动本地视口，不触发页面祖先或右侧内容滚动。
  const reveal = () => {
    const parts = target.split("/").map((part) => {
      try { return decodeURIComponent(part); } catch { return part; }
    });
    const category = db.categories.find((c) => c.id === parts[4] && c.spaceId === parts[3]);
    const space = db.spaces.find((s) => s.id === parts[3]);
    const parents: string[] = [];
    let current = category;
    const seen = new Set<string>();
    while (current && !seen.has(current.id)) {
      seen.add(current.id);
      if (current.parentId) parents.push(current.parentId);
      current = db.categories.find((c) => c.id === current?.parentId && c.spaceId === category?.spaceId);
    }
    if (space) parents.push(space.id);
    const next = [...new Set([...expanded.filter((id) => validIds.has(id)), ...parents])];
    if (next.join() !== expanded.join()) setExpanded(next);
    if (revealTimer.current) clearTimeout(revealTimer.current);
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    revealTimer.current = setTimeout(
      scrollTarget,
      parents.some((id) => !expanded.includes(id)) && !reduced ? 320 : 0,
    );
  };
  const revealRoute = useEffectEvent(reveal);
  useEffect(() => {
    revealRoute();
    return () => { if (revealTimer.current) clearTimeout(revealTimer.current); };
  }, [target]);
  useEffect(() => () => {
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
  }, []);
  // DOM-only activity feedback avoids re-rendering the tree for each native scroll event.
  // 滚动反馈仅更新 DOM 属性，避免每次原生滚动都重新渲染目录树。
  const handleScroll = () => {
    if (viewport.current) viewport.current.dataset.scrolling = "true";
    if (scrollTimer.current) clearTimeout(scrollTimer.current);
    scrollTimer.current = setTimeout(() => {
      if (viewport.current) viewport.current.dataset.scrolling = "false";
    }, 700);
  };
  const collapseAll = () => {
    pendingReveal.current = false;
    if (revealTimer.current) clearTimeout(revealTimer.current);
    setExpanded([]);
  };
  const name = (v: LocalizedText) =>
    i18n.resolvedLanguage === "zh-CN" ? (v.zh ?? v.en) : v.en;
  const toggle = (id: string) =>
    setExpanded(
      expanded.includes(id)
        ? expanded.filter((x) => x !== id && validIds.has(x))
        : [...expanded.filter((x) => validIds.has(x)), id],
    );
  /* Keep recursion mounted: parent collapse preserves descendant preferences and animation.
   * 保留递归子节点：父级折叠不清除后代偏好，也不会中断收起动画。 */
  const tree = (spaceId: string, parentId: string | null): ReactNode =>
    db.categories
      .filter((c) => c.spaceId === spaceId && c.parentId === parentId)
      .sort((a, b) => a.order - b.order)
      .map((c) => {
        const children = db.categories.some(
          (x) => x.spaceId === spaceId && x.parentId === c.id,
        );
        return (
          <ResourceTreeNode
            key={c.id}
            label={name(c.name)}
            to={"/resource/spaces/" + spaceId + "/" + encodeURIComponent(c.id)}
            count={filterResources(db, { category: c.id }).length}
            expanded={expanded.includes(c.id)}
            onToggle={() => toggle(c.id)}
            onNavigate={onNavigate}
          >
            {children ? tree(spaceId, c.id) : undefined}
          </ResourceTreeNode>
        );
      });
  const items = [
    ["", LibraryIcon, "all"],
    ["/favorites", Star, "favorites"],
    ["/recent", Clock, "recent"],
    ["/read-later", Bookmark, "readLater"],
    ["/archive", Archive, "archive"],
  ] as const;
  return (
    <nav className="rl-navigation" aria-label={t("lib.title")}>
      <header className="rl-sidebar-header">
        <h2>{t("lib.title")}</h2>
        <button type="button" title={t("lib.collapseAll")} aria-label={t("lib.collapseAll")} onClick={(event) => { event.currentTarget.focus(); collapseAll(); }}>
          <FoldVertical size={16} aria-hidden="true" />
        </button>
        <button type="button" title={t("lib.revealSelected")} aria-label={t("lib.revealSelected")}
          disabled={!target.startsWith("/resource/spaces/")} onClick={reveal}>
          <LocateFixed size={16} aria-hidden="true" />
        </button>
      </header>
      <div className="rl-sidebar-scroll" ref={viewport} onScroll={handleScroll} tabIndex={0} aria-label={t("lib.navigationScroll")}>

        {items.map(([path, Icon, key]) => (
          <NavLink key={key} end to={{ pathname: "/resource" + path, search }} onClick={onNavigate}>
            <Icon size={16} />
            <span>{t("lib." + key)}</span>
          </NavLink>
        ))}
        <h3>{t("lib.spaces")}</h3>
        <ul className="rl-resource-tree">
          {db.spaces
            .slice()
            .sort((a, b) => a.order - b.order)
            .map((s) => (
              <ResourceTreeNode
                key={s.id}
                label={name(s.name)}
                to={"/resource/spaces/" + s.id}
                count={filterResources(db, { space: s.id }).length}
                expanded={expanded.includes(s.id)}
                onToggle={() => toggle(s.id)}
                onNavigate={onNavigate}
                end
              >
                {db.categories.some(
                  (c) => c.spaceId === s.id && c.parentId === null,
                )
                  ? tree(s.id, null)
                  : undefined}
              </ResourceTreeNode>
            ))}
        </ul>
        <h3>
          {t("lib.collections")}
          <button
            aria-label={t("lib.create")}
            onClick={() => onManage("collections")}
          >
            +
          </button>
        </h3>
        {db.collections
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((c) => (
            <NavLink
              to={{ pathname: "/resource/collections/" + c.id, search }}
              key={c.id}
              onClick={onNavigate}
            >
              <Folder size={14} />
              <span>{c.name}</span>
              <small>
                {
                  db.collectionRelations.filter((r) => r.collectionId === c.id)
                    .length
                }
              </small>
            </NavLink>
          ))}
        {/* Visibility is shared separately from URL-backed selection: collapsing never resets tags.
            可见性与 URL 选中状态独立共享：折叠不会重置标签，也不写入持久化偏好。 */}
        <section className="rl-sidebar-tags">
          <h3>
            <button type="button" className="rl-tags-trigger" aria-expanded={tagsExpanded}
              aria-controls={tagsContentId} onClick={() => onTagsExpandedChange(!tagsExpanded)}>
              <ChevronRight size={14} aria-hidden="true" />
              <span>{t("lib.tags")}</span>
              {selectedTags.length > 0 && <small>{selectedTags.length}</small>}
            </button>
          </h3>
          <div id={tagsContentId} className="rl-tags-expansion" data-expanded={tagsExpanded}
            inert={!tagsExpanded} aria-hidden={!tagsExpanded}>
            <div className="rl-tags-clip">
              <div className="rl-tag-options">
                {db.tags.slice().sort((a, b) =>
                  db.tagRelations.filter((r) => r.tagId === b.id).length -
                  db.tagRelations.filter((r) => r.tagId === a.id).length,
                ).map((tag) => (
                  <label className="rl-tag-option" key={tag.id}>
                    <input type="checkbox" checked={selectedTags.includes(tag.id)}
                      onChange={(event) => onTagsChange(event.target.checked
                        ? [...selectedTags, tag.id] : selectedTags.filter((id) => id !== tag.id))} />
                    <span>{tag.name}</span>
                    <small>{db.tagRelations.filter((r) => r.tagId === tag.id).length}</small>
                  </label>
                ))}
                {selectedTags.filter((id) => !db.tags.some((tag) => tag.id === id)).map((id) => (
                  <label className="rl-tag-option" key={id}>
                    <input type="checkbox" checked onChange={() => onTagsChange(selectedTags.filter((tag) => tag !== id))} />
                    <span>{id}</span>
                  </label>
                ))}
              </div>
              <label className="rl-tag-mode">{t("lib.tagMode")}
                <select value={tagMode} onChange={(event) => onTagModeChange(event.target.value)}>
                  <option value="and">{t("lib.and")}</option>
                  <option value="or">{t("lib.or")}</option>
                </select>
              </label>
              <button onClick={() => onManage("tags")}>{t("lib.browseTags")}</button>
            </div>
          </div>
        </section>
        <h3>{t("lib.management")}</h3>
        <NavLink to={{ pathname: "/resource/manage", search }} onClick={onNavigate}>
          <Settings size={16} />
          {t("lib.manage")}
        </NavLink>
      </div>
    </nav>
  );
}

/* From Uiverse.io by ashif_6672 */
/* Disclosure buttons and route links stay separate so expanding never changes filters.
 * 展开按钮与路由链接独立，避免展开操作意外改变分类筛选。 */
function ResourceTreeNode({
  label,
  to,
  count,
  expanded,
  onToggle,
  onNavigate,
  end = false,
  children,
}: {
  label: string;
  to: string;
  count: number;
  expanded: boolean;
  onToggle: () => void;
  onNavigate?: () => void;
  end?: boolean;
  children?: ReactNode;
}) {
  // Per-instance IDs avoid collisions between desktop and mobile navigation.
  // 每个实例独立生成 ID，避免桌面导航与移动抽屉重复。
  // Navigation changes scope only; filters/search/sort stay in the URL.
  // 导航仅改变范围；辅助筛选、搜索和排序保留在 URL 中。
  const navigationSearch = useLocation().search;
  const childrenId = useId();
  const Icon = children ? (expanded ? FolderOpen : Folder) : File;
  return (
    <li className="rl-resource-tree-item">
      <div className="rl-resource-tree-row">
        {children ? (
          <button
            type="button"
            aria-label={label}
            aria-expanded={expanded}
            aria-controls={childrenId}
            onClick={(event) => {
              // Restore descendant focus before the subtree becomes inert.
              // 子树禁用前将内部焦点恢复至父级按钮。
              const panel = document.getElementById(childrenId);
              if (expanded && panel?.contains(document.activeElement)) event.currentTarget.focus();
              onToggle();
            }}
          >
            <Icon size={16} aria-hidden="true" />
          </button>
        ) : (
          <span className="rl-resource-tree-leaf">
            <Icon size={16} aria-hidden="true" />
          </span>
        )}
        <NavLink to={{ pathname: to, search: navigationSearch }} end={end} onClick={onNavigate} title={label}>
          <span>{label}</span>
          <small>{count}</small>
        </NavLink>
      </div>
      {children && (
        <div
          id={childrenId}
          className="rl-resource-tree-expansion"
          data-expanded={expanded}
          aria-hidden={!expanded}
          inert={!expanded}
        >
          <div className="rl-resource-tree-clip">
            <ul className="rl-resource-tree-children">{children}</ul>
          </div>
        </div>
      )}
    </li>
  );
}
