/**
 * @file Share selection/actions across list, grid and table views; native website links
 * remain separate from local-file/font access. Repository writes report failures to the
 * parent.
 *
 * 列表、网格和表格共用选择与操作；原生网站链接与本地文件及字体访问分别处理。仓库写入失败向父级报告。
 */
import { useEffect, useState } from "react";
import {
  Archive,
  Bookmark,
  Copy,
  File,
  Globe,
  MoreHorizontal,
  Pencil,
  Trash,
  Type,
} from "lucide-react";
import { useResourceTranslation } from "../useResourceTranslation";
import type { Library, Resource } from "../types";
import { loadFile, updateLibrary } from "../repository";
import { descendants, now, reorderResource } from "../domain";
import { normalizeUrl } from "../bookmarkParser";
import { Modal } from "./Modal";
import { resources as legacyResources } from "../../../registry";
import { gradientToolI18nEntries } from "../gradientTools";
import { fileUrl, openResource } from "../files";
import {
  categoryPath,
  resourceAccessModesFor,
  resourceTypeLabel,
} from "../presentation";
/**
 * Preview a font resource with editable sample text. Load a FontFace from
 * bundled/IndexedDB bytes; cleanup releases handles already available at that time and
 * guard against late font registration. close requests unmount.
 *
 * 使用可编辑示例文本预览字体资源。由内置或 IndexedDB 内容加载 FontFace，清理时释放当时已获得的字体及对象 URL，并阻止过时字体注册；close 请求卸载。
 */
export function FontResourcePreview({
  resource,
  close,
}: {
  resource: Resource;
  close: () => void;
}) {
  const { t } = useResourceTranslation();
  const [text, setText] = useState(
    "The quick brown fox jumps over the lazy dog. 你好，世界。",
  );
  const [error, setError] = useState("");
  /*
   * Guard late FontFace registration and release available font/object URLs during cleanup;
   * this does not cancel pending file/font promises.
   * 阻止过时 FontFace 注册，清理时释放已获得的字体及对象 URL；不会取消待完成的文件或字体 Promise。
   */
  useEffect(() => {
    let disposed = false;
    let objectUrl: string | undefined;
    let font: FontFace | undefined;
    const load = async () => {
      try {
        const url = resource.fileRef?.startsWith("builtin:")
          ? fileUrl(resource.fileRef)
          : (objectUrl = URL.createObjectURL(
              await loadFile(resource.fileRef!.slice(4)),
            ));
        font = await new FontFace("ResourcePreview", `url("${url}")`).load();
        if (!disposed) document.fonts.add(font);
      } catch (e) {
        setError(String(e));
      }
    };
    void load();
    return () => {
      disposed = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      if (font) document.fonts.delete(font);
    };
  }, [resource]);
  return (
    <Modal title={resource.title} close={close}>
      <div className="rl-form">
        <label>
          {t("lib.previewText")}
          <input value={text} onChange={(e) => setText(e.target.value)} />
        </label>
        <p className="rl-font-preview">{text}</p>
        <p>
          {resource.font?.family} · {resource.font?.style} ·{" "}
          {resource.font?.weight} · {resource.font?.format}
        </p>
        <p>{resource.font?.license}</p>
        {error && <p role="alert">{error}</p>}
        <button
          onClick={() =>
            void openResource(resource).catch((e) => setError(String(e)))
          }
        >
          {t("lib.downloadFile")}
        </button>
      </div>
    </Modal>
  );
}
/**
 * Render supplied resources in table/grid/list form with controlled selected IDs.
 * onSelect/edit/remove/report/onSort delegate to the parent; categoryId scopes manual
 * ordering and sort indicates the current order. Local state owns menus/details/font
 * previews only.
 *
 * 将传入资源按表格、网格或列表展示，选中 ID 受控。onSelect、edit、remove、report、onSort 委托父级，categoryId 限定手动排序范围，sort 表示当前排序。仅菜单、详情及字体预览使用本地状态。
 */
export function ResourceViews({
  db,
  resources,
  view,
  selected,
  onSelect,
  edit,
  remove,
  report,
  onSort,
  categoryId,
  sort,
}: {
  db: Library;
  resources: Resource[];
  view: string;
  selected: string[];
  onSelect: (ids: string[]) => void;
  edit: (r: Resource) => void;
  remove: (ids: string[]) => void;
  report: (message: string) => void;
  onSort: (sort: string) => void;
  categoryId?: string;
  sort?: string;
}) {
  const { t, i18n } = useResourceTranslation();
  const [preview, setPreview] = useState<Resource>();
  const [details, setDetails] = useState<Resource>();
  const [menu, setMenu] = useState<string>();
  const zh = i18n.resolvedLanguage === "zh-CN";
  const act = (fn: () => void) => {
    try {
      fn();
    } catch (e) {
      report(String(e));
    }
  };
  const toggleSelect = (id: string) =>
    onSelect(
      selected.includes(id)
        ? selected.filter((x) => x !== id)
        : [...selected, id],
    );
  /*
   * Record an attempted view open separately from link/file success; persistence errors are
   * reported without changing anchor semantics.
   * 记录视图打开尝试，不依赖链接或文件最终成功；持久化错误上报而不改变链接语义。
   */
  const visit = (r: Resource) =>
    act(() =>
      updateLibrary((next) => {
        const item = next.resources.find((x) => x.id === r.id)!;
        item.lastVisitedAt = now();
        item.visitCount++;
      }),
    );
  const actions = (r: Resource) => (
    <div className="rl-actions">
      <button
        aria-label={t("lib.more")}
        aria-expanded={menu === r.id}
        onClick={() => setMenu(menu === r.id ? undefined : r.id)}
      >
        <MoreHorizontal size={18} />
      </button>
      {menu === r.id && (
        <div
          className="rl-action-menu"
          onKeyDown={(e) => {
            if (e.key === "Escape") setMenu(undefined);
          }}
        >
          <button
            onClick={() => {
              setDetails(r);
              setMenu(undefined);
            }}
          >
            {t("lib.details")}
          </button>
          <button
            onClick={() => {
              edit(r);
              setMenu(undefined);
            }}
          >
            <Pencil size={14} />
            {t("lib.edit")}
          </button>
          <button
            onClick={() => {
              void navigator.clipboard
                .writeText(r.url ?? r.fileRef ?? "")
                .then(() => report(t("lib.copied")))
                .catch((e) => report(String(e)));
              setMenu(undefined);
            }}
          >
            <Copy size={14} />
            {t("lib.copy")}
          </button>
          <button
            onClick={() =>
              act(() => {
                updateLibrary((next) => {
                  const item = next.resources.find((x) => x.id === r.id)!;
                  item.status =
                    r.status === "read-later" ? "active" : "read-later";
                  item.updatedAt = now();
                });
                setMenu(undefined);
              })
            }
          >
            <Bookmark size={14} />
            {t("lib.readLater")}
          </button>
          <button
            onClick={() =>
              act(() => {
                updateLibrary((next) => {
                  const item = next.resources.find((x) => x.id === r.id)!;
                  item.status = r.status === "archived" ? "active" : "archived";
                  item.updatedAt = now();
                });
                setMenu(undefined);
              })
            }
          >
            <Archive size={14} />
            {t(r.status === "archived" ? "lib.restore" : "lib.archive")}
          </button>
          <button
            onClick={() => {
              remove([r.id]);
              setMenu(undefined);
            }}
          >
            <Trash size={14} />
            {t("lib.delete")}
          </button>
          {(["up", "down"] as const).map((direction) => (
            <button
              key={direction}
              onClick={() =>
                act(() => {
                  updateLibrary((next) =>
                    reorderResource(
                      next,
                      r.id,
                      resources.map((item) => item.id),
                      direction,
                      categoryId,
                    ),
                  );
                  onSort("manual");
                  setMenu(undefined);
                })
              }
            >
              {t(direction === "up" ? "lib.moveUp" : "lib.moveDown")}
            </button>
          ))}
        </div>
      )}
    </div>
  );
  /*
   * Translate untouched migrated/built-in titles & descriptions only; user edits remain
   * literal even when an original source is still attached.
   * 仅翻译未修改的迁移/内置标题与说明；即使仍有关联原来源，用户编辑内容也保持原文。
   */
  const localizedEntry = (r: Resource) =>
    gradientToolI18nEntries.find((item) =>
      db.sources.some(
        (source) =>
          source.resourceId === r.id && source.id === item.sourceId,
      ),
    );
  const title = (r: Resource) => {
    const entry = localizedEntry(r);
    return entry && entry.title === r.title
      ? t("items." + entry.i18nKey + ".title")
      : r.title;
  };
  const description = (r: Resource) => {
    const entry = localizedEntry(r);
    if (entry && entry.description === r.description)
      return t("items." + entry.i18nKey + ".description");
    const legacy = legacyResources.find((item) =>
      db.sources.some(
        (source) =>
          source.resourceId === r.id && source.id === "legacy:" + item.id,
      ),
    );
    return legacy && legacy.description === r.description
      ? t("items." + legacy.id + ".description")
      : r.description;
  };
  const scopeCategories = categoryId ? descendants(db, categoryId) : undefined;
  const primaryCategoryLabel = (r: Resource) => {
    const relations = db.categoryRelations.filter((x) => x.resourceId === r.id);
    const matched =
      (scopeCategories
        ? relations.find((x) => scopeCategories.has(x.categoryId))
        : undefined) ?? relations[0];
    const cat = matched
      ? db.categories.find((c) => c.id === matched.categoryId)
      : undefined;
    if (cat) return zh ? (cat.name.zh ?? cat.name.en) : cat.name.en;
    return r.url ? new URL(r.url).hostname : r.font?.format;
  };
  const body = (r: Resource) => {
    const context = primaryCategoryLabel(r);
    return (
      <>
        <span className="rl-resource-icon">
          {r.type === "font" || !!r.font ? (
            <Type size={20} />
          ) : r.type === "file" ? (
            <File size={20} />
          ) : (
            <Globe size={20} />
          )}
        </span>
        <span className="rl-resource-text">
          <strong>{title(r)}</strong>
          <small>
            {resourceTypeLabel(r.type, zh)}
            {context ? ` · ${context}` : ""}
          </small>
          {view === "grid" && r.description && <p>{description(r)}</p>}
        </span>
      </>
    );
  };
  const link = (r: Resource) =>
    r.url && normalizeUrl(r.url) && !r.fileRef ? (
      <a
        className="rl-resource-link"
        href={r.url}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => visit(r)}
      >
        {body(r)}
      </a>
    ) : (
      <button
        className="rl-resource-link"
        onClick={() => {
          visit(r);
          if ((r.type === "font" || !!r.font)) setPreview(r);
          else void openResource(r).catch((e) => report(String(e)));
        }}
      >
        {body(r)}
      </button>
    );
  const tags = (r: Resource) => (
    <div className="rl-tags">
      {db.tagRelations
        .filter((x) => x.resourceId === r.id)
        .slice(0, 3)
        .map((x) => (
          <span className="rl-tag" key={x.tagId}>
            {db.tags.find((t) => t.id === x.tagId)?.name}
          </span>
        ))}
    </div>
  );
  const category = (r: Resource) =>
    db.categoryRelations
      .filter((x) => x.resourceId === r.id)
      .map((x) => categoryPath(db, x.categoryId, zh))
      .join("; ");
  return (
    <>
      {/* Table and list/grid share the same resource identities, actions and parent-controlled selection.
          表格与列表网格共用资源标识、操作及父级受控选择。 */}
      {view === "table" ? (
        <div className="rl-table-scroll">
          <table>
            <thead>
              <tr>
                <th>
                  <input
                    aria-label={t("lib.selectAll")}
                    type="checkbox"
                    checked={
                      resources.length > 0 &&
                      resources.every((r) => selected.includes(r.id))
                    }
                    onChange={(e) =>
                      onSelect(
                        e.target.checked ? resources.map((r) => r.id) : [],
                      )
                    }
                  />
                </th>
                {[
                  "name",
                  "url",
                  "spaces",
                  "categories",
                  "tags",
                  "status",
                  "added",
                  "visited",
                  "actions",
                ].map((key) => (
                  <th key={key}>
                    {["name", "added", "visited"].includes(key) ? (
                      <button
                        onClick={() =>
                          onSort(
                            key === "name"
                              ? sort === "az"
                                ? "za"
                                : "az"
                              : key,
                          )
                        }
                      >
                        {t("lib." + key)}
                      </button>
                    ) : (
                      t("lib." + key)
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {resources.map((r) => (
                <tr key={r.id}>
                  <td>
                    <input
                      aria-label={title(r)}
                      type="checkbox"
                      checked={selected.includes(r.id)}
                      onChange={() => toggleSelect(r.id)}
                    />
                  </td>
                  <td>{link(r)}</td>
                  <td className="rl-url">{r.url ?? r.fileRef}</td>
                  <td>
                    {db.spaces
                      .filter((s) =>
                        db.categoryRelations.some(
                          (x) =>
                            x.resourceId === r.id &&
                            db.categories.some(
                              (c) =>
                                c.id === x.categoryId && c.spaceId === s.id,
                            ),
                        ),
                      )
                      .map((s) => (zh ? (s.name.zh ?? s.name.en) : s.name.en))
                      .join("; ")}
                  </td>
                  <td>{category(r)}</td>
                  <td>{tags(r)}</td>
                  <td>{t("lib.status." + r.status)}</td>
                  <td>{r.createdAt.slice(0, 10)}</td>
                  <td>{r.lastVisitedAt?.slice(0, 10) ?? "—"}</td>
                  <td>{actions(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className={"rl-results rl-" + (view === "grid" ? "grid" : "list")}>
          {resources.map((r) => (
            <article key={r.id}>
              <input
                type="checkbox"
                aria-label={title(r)}
                checked={selected.includes(r.id)}
                onChange={() => toggleSelect(r.id)}
              />
              {link(r)}
              {tags(r)}
              {r.status !== "active" && (
                <small>{t("lib.status." + r.status)}</small>
              )}
              {actions(r)}
            </article>
          ))}
        </div>
      )}
      {preview && (
        <FontResourcePreview
          resource={preview}
          close={() => setPreview(undefined)}
        />
      )}
      {details && (() => {
        const paths = db.categoryRelations
          .filter((x) => x.resourceId === details.id)
          .map((x) => categoryPath(db, x.categoryId, zh))
          .filter(Boolean);
        const topCategories = [...new Set(paths.map((p) => p.split(" / ")[0]))];
        const subcategories = [
          ...new Set(
            paths
              .map((p) => p.split(" / ").slice(1).join(" / "))
              .filter(Boolean),
          ),
        ];
        const accessLabel = resourceAccessModesFor(details)
          .map((mode) => t("lib.access." + mode))
          .join(zh ? "、" : ", ");
        return (
          <Modal title={title(details)} close={() => setDetails(undefined)}>
            <div className="rl-form">
              {description(details) && <p>{description(details)}</p>}
              <dl className="rl-details-meta">
                {topCategories.length > 0 && (
                  <div>
                    <dt>{t("lib.category")}</dt>
                    <dd>{topCategories.join("; ")}</dd>
                  </div>
                )}
                {subcategories.length > 0 && (
                  <div>
                    <dt>{t("lib.subcategory")}</dt>
                    <dd>{subcategories.join("; ")}</dd>
                  </div>
                )}
                <div>
                  <dt>{t("lib.type")}</dt>
                  <dd>{resourceTypeLabel(details.type, zh)}</dd>
                </div>
                <div>
                  <dt>{t("lib.accessMode")}</dt>
                  <dd>{accessLabel}</dd>
                </div>
                <div>
                  <dt>{t(details.url ? "lib.website" : "lib.url")}</dt>
                  <dd className="rl-url">{details.url ?? details.fileRef}</dd>
                </div>
                <div>
                  <dt>{t("lib.status")}</dt>
                  <dd>
                    {t("lib.status." + details.status)} ·{" "}
                    {details.createdAt.slice(0, 10)}
                  </dd>
                </div>
              </dl>
              {tags(details)}
              <div>
                <button
                  onClick={() => {
                    edit(details);
                    setDetails(undefined);
                  }}
                >
                  {t("lib.edit")}
                </button>
              </div>
              <h3>{t("lib.source")}</h3>
              {db.sources
                .filter((s) => s.resourceId === details.id)
                .map((s) => (
                  <div key={s.id}>
                    <strong>
                      {s.sourceFile ?? t("lib.source." + s.sourceType)}
                    </strong>
                    <p>{s.originalTitle}</p>
                    <p>{s.originalPath?.join(" / ")}</p>
                    <small>{s.originalAddedAt}</small>
                  </div>
                ))}
            </div>
          </Modal>
        );
      })()}
    </>
  );
}
