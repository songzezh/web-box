/**
 * @file Render resource-system views, localized space/category trees, collections and
 * popular tags; expansion preferences persist independently of navigation.
 *
 * 渲染资源系统视图、本地化空间分类树、集合和常用标签；展开偏好独立于导航持久化。
 */
import { usePreference } from "../usePreference";
import { NavLink } from "react-router-dom";
import {
  Archive,
  Bookmark,
  ChevronDown,
  ChevronRight,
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
  /*
   * Recurse within one space in sibling order; expansion hides children and counts include
   * the complete category subtree.
   * 在单个空间内按同级顺序递归；展开状态决定子级显示，计数包含完整分类子树。
   */
  const tree = (
    spaceId: string,
    parentId: string | null,
    depth = 0,
  ): React.ReactNode =>
    db.categories
      .filter((c) => c.spaceId === spaceId && c.parentId === parentId)
      .sort((a, b) => a.order - b.order)
      .map((c) => {
        const children = db.categories.some((x) => x.parentId === c.id);
        return (
          <div key={c.id}>
            <div
              className="rl-tree-row"
              style={{ paddingInlineStart: depth * 12 + 8 }}
            >
              {children ? (
                <button
                  aria-label={name(c.name)}
                  aria-expanded={expanded.includes(c.id)}
                  onClick={() => toggle(c.id)}
                >
                  {expanded.includes(c.id) ? (
                    <ChevronDown size={14} />
                  ) : (
                    <ChevronRight size={14} />
                  )}
                </button>
              ) : (
                <span className="rl-tree-spacer" />
              )}
              <NavLink
                to={
                  "/resource/spaces/" + spaceId + "/" + encodeURIComponent(c.id)
                }
                onClick={onNavigate}
                title={name(c.name)}
              >
                <span>{name(c.name)}</span>
                <small>{filterResources(db, { category: c.id }).length}</small>
              </NavLink>
            </div>
            {children &&
              expanded.includes(c.id) &&
              tree(spaceId, c.id, depth + 1)}
          </div>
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
      {db.spaces
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((s) => (
          <div key={s.id}>
            <div className="rl-tree-row">
              <button
                aria-label={name(s.name)}
                aria-expanded={expanded.includes(s.id)}
                onClick={() => toggle(s.id)}
              >
                {expanded.includes(s.id) ? (
                  <ChevronDown size={14} />
                ) : (
                  <ChevronRight size={14} />
                )}
              </button>
              <NavLink to={"/resource/spaces/" + s.id} end onClick={onNavigate}>
                <Folder size={15} />
                <span title={name(s.name)}>{name(s.name)}</span>
                <small>{filterResources(db, { space: s.id }).length}</small>
              </NavLink>
            </div>
            {expanded.includes(s.id) && tree(s.id, null)}
          </div>
        ))}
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
