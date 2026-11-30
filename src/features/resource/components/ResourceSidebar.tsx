/**
 * @file Render resource-system views, localized space/category trees, collections and
 * popular tags; expansion preferences persist independently of navigation.
 *
 * 渲染资源系统视图、本地化空间分类树、集合和常用标签；展开偏好独立于导航持久化。
 */
import { useId, type ReactNode } from "react";
import { usePreference } from "../usePreference";
import { NavLink } from "react-router-dom";
import {
  Archive,
  Bookmark,
  File,
  FolderOpen,
  Clock,
  Folder,
  Library as LibraryIcon,
  Settings,
  Star,
  Tags,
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
}: {
  db: Library;
  onNavigate?: () => void;
  onManage: (section: string) => void;
}) {
  const { t, i18n } = useResourceTranslation();
  const [expanded, setExpanded] = usePreference<string[]>(
    "web-box:resource-expanded",
    [],
  );
  const name = (v: LocalizedText) =>
    i18n.resolvedLanguage === "zh-CN" ? (v.zh ?? v.en) : v.en;
  const toggle = (id: string) =>
    setExpanded(
      expanded.includes(id)
        ? expanded.filter((x) => x !== id)
        : [...expanded, id],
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
      <h2>{t("lib.title")}</h2>
      {items.map(([path, Icon, key]) => (
        <NavLink key={key} end to={"/resource" + path} onClick={onNavigate}>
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
            to={"/resource/collections/" + c.id}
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
      <h3>{t("lib.tags")}</h3>
      {db.tags
        .slice()
        .sort(
          (a, b) =>
            db.tagRelations.filter((r) => r.tagId === b.id).length -
            db.tagRelations.filter((r) => r.tagId === a.id).length,
        )
        .slice(0, 8)
        .map((tag) => (
          <NavLink
            to={"/resource/tags/" + encodeURIComponent(tag.id)}
            key={tag.id}
            onClick={onNavigate}
          >
            <Tags size={14} />
            <span>{tag.name}</span>
            <small>
              {db.tagRelations.filter((r) => r.tagId === tag.id).length}
            </small>
          </NavLink>
        ))}
      <button onClick={() => onManage("tags")}>{t("lib.browseTags")}</button>
      <h3>{t("lib.management")}</h3>
      <NavLink to="/resource/manage" onClick={onNavigate}>
        <Settings size={16} />
        {t("lib.manage")}
      </NavLink>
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
            onClick={onToggle}
          >
            <Icon size={16} aria-hidden="true" />
          </button>
        ) : (
          <span className="rl-resource-tree-leaf">
            <Icon size={16} aria-hidden="true" />
          </span>
        )}
        <NavLink to={to} end={end} onClick={onNavigate} title={label}>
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
