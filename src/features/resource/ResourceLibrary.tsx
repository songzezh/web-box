import { useRef, useState } from "react";
import { Link, useLocation, useSearchParams } from "react-router-dom";
import { useResourceTranslation } from "./useResourceTranslation";
import {
  Grid2X2,
  List,
  Menu,
  PanelLeftClose,
  Plus,
  Search,
  Table,
  X,
} from "lucide-react";
import { tools } from "../../registry";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import {
  LIBRARY_KEY,
  commitLibrary,
  useLibrary,
  updateLibrary,
} from "./repository";
import { ensureTag, filterResources, now, removeResources } from "./domain";
import type { Filters } from "./domain";
import type { Resource } from "./types";
import { ResourceSidebar } from "./components/ResourceSidebar";
import { usePreference } from "./usePreference";
import { ResourceViews } from "./components/ResourceViews";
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
export default function ResourceLibrary({
  legacyCategory,
}: {
  legacyCategory?: string;
}) {
  const { db, error } = useLibrary();
  const copy = useCatalogTranslation();
  const { t, i18n } = useResourceTranslation();
  const { pathname } = useLocation();
  const [params, setParams] = useSearchParams();
  const [view, setView] = usePreference("web-box:resource-view", "list");
  const [collapsed, setCollapsed] = usePreference(
    "web-box:resource-collapsed",
    false,
  );
  const [sort, setSort] = usePreference("web-box:resource-sort", "az");
  const [selected, setSelected] = useState<string[]>([]);
  const [editor, setEditor] = useState<Resource | "new">();
  const [manager, setManager] = useState<string>();
  const [transfer, setTransfer] = useState<string>();
  const [deleting, setDeleting] = useState<string[]>();
  const [message, setMessage] = useState("");
  const [bulkTag, setBulkTag] = useState("");
  const [bulkCollection, setBulkCollection] = useState("");
  const [bulkCategory, setBulkCategory] = useState("");
  const drawer = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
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
  const routeCollection = section === "collections" ? parts[2] : undefined;
  const filters: Filters = {
    q: params.get("q") ?? "",
    space: params.get("space") || routeSpace,
    category: params.get("category") || routeCategory,
    tags: [
      ...new Set([
        ...(params.get("tags")?.split(",").filter(Boolean) ?? []),
        ...(routeTag ? [routeTag] : []),
      ]),
    ],
    tagMode: params.get("tagMode") ?? "and",
    collection: params.get("collection") || routeCollection,
    type: params.get("type") ?? "",
    status:
      params.get("status") ||
      (section === "archive"
        ? "archived"
        : section === "read-later"
          ? "read-later"
          : ""),
    source: params.get("source") ?? "",
    favorite: section === "favorites" || params.get("favorite") === "true",
    recent: section === "recent",
    sort: params.get("sort") || (section === "recent" ? "visited" : sort),
  };
  const results = filterResources(db, filters);
  const selectedVisible = selected.filter((id) =>
    results.some((r) => r.id === id),
  );
  const active = [...params.entries()];
  const title = routeCategory
    ? categoryPath(db, routeCategory, zh)
    : routeSpace
      ? label(db.spaces.find((s) => s.id === routeSpace)?.name ?? { en: "" })
      : routeTag
        ? db.tags.find((t) => t.id === routeTag)?.name
        : routeCollection
          ? db.collections.find((c) => c.id === routeCollection)?.name
          : t(
              "lib." +
                ({
                  favorites: "favorites",
                  recent: "recent",
                  "read-later": "readLater",
                  archive: "archive",
                  manage: "manage",
                }[section] ?? "all"),
            );
  const validPath =
    section === "spaces"
      ? parts.length >= 3 && parts.length <= 4
      : ["tags", "collections"].includes(section)
        ? parts.length === 3
        : [
            "",
            "favorites",
            "recent",
            "read-later",
            "archive",
            "manage",
          ].includes(section) && parts.length <= 2;
  const notFound =
    (!validPath && !legacyCategory) ||
    (routeSpace && !db.spaces.some((s) => s.id === routeSpace)) ||
    (routeCategory &&
      !db.categories.some(
        (c) =>
          c.id === routeCategory && (!routeSpace || c.spaceId === routeSpace),
      )) ||
    (routeTag && !db.tags.some((t) => t.id === routeTag)) ||
    (routeCollection && !db.collections.some((c) => c.id === routeCollection));
  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
    setSelected([]);
  };
  const run = (fn: () => void) => {
    try {
      fn();
      setMessage(t("lib.saved"));
    } catch (e) {
      setMessage(t("lib.operationFailed") + " " + String(e));
    }
  };
  const bulk = (action: string) =>
    run(() => {
      const next = structuredClone(db);
      for (const id of selectedVisible) {
        if (action === "favorite" || action === "unfavorite") {
          next.favorites = next.favorites.filter(
            (f) => f.entityType !== "resource" || f.entityId !== id,
          );
          if (action === "favorite")
            next.favorites.push({
              entityType: "resource",
              entityId: id,
              createdAt: now(),
            });
        }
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
  const nav = (mobile = false) => (
    <ResourceSidebar
      db={db}
      onManage={(s) => {
        setManager(s);
        if (mobile) drawer.current?.close();
      }}
      onNavigate={() => {
        setSelected([]);
        if (mobile) {
          drawer.current?.close();
          trigger.current?.focus();
        }
      }}
    />
  );
  return (
    <section className={"rl-layout" + (collapsed ? " rl-collapsed" : "")}>
      {!collapsed && <aside className="rl-sidebar">{nav()}</aside>}
      <dialog
        ref={drawer}
        className="rl-drawer"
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
      </dialog>
      <div className="rl-content">
        <div className="rl-topline">
          <button
            className="rl-desktop-toggle"
            aria-label={t("lib.collapse")}
            aria-expanded={!collapsed}
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeftClose size={18} />
          </button>
          <button
            ref={trigger}
            className="rl-mobile-toggle"
            aria-label={t("lib.title")}
            onClick={() => drawer.current?.showModal()}
          >
            <Menu size={18} />
          </button>
          <nav aria-label={t("lib.breadcrumb")}>
            <Link to="/resource">{t("lib.title")}</Link>
            <span> / </span>
            <span aria-current="page">{title}</span>
          </nav>
        </div>
        <header className="rl-heading">
          <div>
            <h1>{notFound ? t("lib.notFound") : title}</h1>
            <p>
              {t("lib.resourceCount", { count: results.length })} ·{" "}
              {t("lib.localFirst")}
            </p>
          </div>
          <button className="rl-primary" onClick={() => setEditor("new")}>
            <Plus size={18} />
            {t("lib.add")}
          </button>
        </header>
        {section === "" && !legacyCategory && (
          <p className="rl-intro">{t("lib.description")}</p>
        )}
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
        <div className="rl-toolbar">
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
          <button onClick={() => setTransfer("import")}>
            {t("lib.import")}
          </button>
          <button onClick={() => setTransfer("export")}>
            {t("lib.export")}
          </button>
        </div>
        <details className="rl-filters">
          <summary>{t("lib.filters")}</summary>
          <div className="rl-filter-grid">
            <label>
              {t("lib.spaces")}
              <select
                value={params.get("space") ?? ""}
                onChange={(e) => set("space", e.target.value)}
              >
                <option value="">{t("lib.any")}</option>
                {db.spaces.map((s) => (
                  <option key={s.id} value={s.id}>
                    {label(s.name)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("lib.categories")}
              <select
                value={params.get("category") ?? ""}
                onChange={(e) => set("category", e.target.value)}
              >
                <option value="">{t("lib.any")}</option>
                {db.categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {label(db.spaces.find((s) => s.id === c.spaceId)!.name)} /{" "}
                    {categoryPath(db, c.id, zh)}
                  </option>
                ))}
              </select>
            </label>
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
              {t("lib.collections")}
              <select
                value={params.get("collection") ?? ""}
                onChange={(e) => set("collection", e.target.value)}
              >
                <option value="">{t("lib.any")}</option>
                {db.collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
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
            <label>
              {t("lib.tags")}
              <select
                multiple
                value={params.get("tags")?.split(",") ?? []}
                onChange={(e) =>
                  set(
                    "tags",
                    [...e.target.selectedOptions].map((x) => x.value).join(","),
                  )
                }
              >
                {db.tags.map((tag) => (
                  <option key={tag.id} value={tag.id}>
                    {tag.name} (
                    {db.tagRelations.filter((x) => x.tagId === tag.id).length})
                  </option>
                ))}
              </select>
            </label>
            <label>
              {t("lib.tagMode")}
              <select
                value={filters.tagMode}
                onChange={(e) => set("tagMode", e.target.value)}
              >
                <option value="and">{t("lib.and")}</option>
                <option value="or">{t("lib.or")}</option>
              </select>
            </label>
            <label className="rl-check">
              <input
                type="checkbox"
                checked={params.get("favorite") === "true"}
                onChange={(e) =>
                  set("favorite", e.target.checked ? "true" : "")
                }
              />
              {t("lib.favorites")}
            </label>
          </div>
        </details>
        {active.length > 0 && (
          <div className="rl-active-filters">
            {active.map(([key, value]) => (
              <button key={key} onClick={() => set(key, "")}>
                {t("lib.filter." + key, {
                  defaultValue: t("lib." + key, { defaultValue: key }),
                })}
                :{" "}
                {key === "tags"
                  ? value
                      .split(",")
                      .map((id) => db.tags.find((t) => t.id === id)?.name)
                      .join(", ")
                  : (db.spaces.find((s) => s.id === value)?.name &&
                      label(db.spaces.find((s) => s.id === value)!.name)) ||
                    (db.categories.find((c) => c.id === value)?.name &&
                      label(db.categories.find((c) => c.id === value)!.name)) ||
                    value}
                <X size={12} />
              </button>
            ))}
            <button
              onClick={() => {
                setParams({});
                setSelected([]);
              }}
            >
              {t("lib.clearAll")}
            </button>
          </div>
        )}
        <div className="rl-results-bar">
          <label className="rl-check">
            <input
              type="checkbox"
              checked={
                results.length > 0 && selectedVisible.length === results.length
              }
              onChange={(e) =>
                setSelected(e.target.checked ? results.map((r) => r.id) : [])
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
              {[
                "favorite",
                "unfavorite",
                "read-later",
                "archived",
                "active",
              ].map((x) => (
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
              <button disabled={!bulkTag.trim()} onClick={() => bulk("tags")}>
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
              <button disabled={!bulkCategory} onClick={() => bulk("category")}>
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
        {section === "favorites" && (
          <div className="rl-tool-favorites">
            {db.favorites
              .filter((f) => f.entityType === "tool")
              .map((f) => tools.find((t) => t.id === f.entityId))
              .filter((x) => !!x)
              .map((tool) => (
                <Link key={tool.id} to={tool.path}>
                  {copy.tool(tool.id)}
                </Link>
              ))}
          </div>
        )}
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
            <h2>{t(notFound ? "lib.notFound" : "lib.empty")}</h2>
            <p>{t("lib.emptyHint")}</p>
          </div>
        )}
      </div>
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
