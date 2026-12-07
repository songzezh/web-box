/**
 * @file Manage category trees, normalized tags and collections through validated
 * repository drafts; deleting organization does not delete resource entities.
 *
 * 通过经过校验的仓库草稿管理分类树、规范化标签和集合；删除组织结构不删除资源实体。
 */
import { useState } from "react";
import { useResourceTranslation } from "../useResourceTranslation";
import { Modal } from "./Modal";
import { categoryPath } from "../presentation";
import type { Library } from "../types";
import {
  ensureTag,
  mergeTags,
  now,
  removeCategory,
  removeCollection,
  uid,
} from "../domain";
import { updateLibrary } from "../repository";
/**
 * Manage the initial organization section against db; all changes pass through
 * updateLibrary validation. Tag renames may merge normalized identities, and
 * category/collection deletion removes memberships while preserving resources. close
 * requests unmount.
 *
 * 根据 initial 管理 db 中的组织分区，所有修改通过 updateLibrary 校验。标签重命名可能合并规范化标识，分类或集合删除仅移除归属并保留资源；close 请求卸载。
 */
export function ResourceManager({
  db,
  initial,
  close,
}: {
  db: Library;
  initial: string;
  close: () => void;
}) {
  const { t, i18n } = useResourceTranslation();
  const [section, setSection] = useState(initial);
  const [query, setQuery] = useState("");
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const [target, setTarget] = useState("");
  const [confirm, setConfirm] = useState(false);
  const items =
    section === "tags"
      ? db.tags.map((x) => ({
          id: x.id,
          name: x.name,
          count: db.tagRelations.filter((r) => r.tagId === x.id).length,
        }))
      : section === "collections"
        ? db.collections
            .slice()
            .sort((a, b) => a.order - b.order)
            .map((x) => ({
              id: x.id,
              name: x.name,
              count: db.collectionRelations.filter(
                (r) => r.collectionId === x.id,
              ).length,
            }))
        : db.categories.map((x) => ({
            id: x.id,
            name: categoryPath(db, x.id, i18n.resolvedLanguage === "zh-CN"),
            count: db.categoryRelations.filter((r) => r.categoryId === x.id)
              .length,
          }));
  const run = (fn: () => void) => {
    try {
      fn();
      setError("");
    } catch (e) {
      setError(String(e));
    }
  };
  /*
   * Normalize tag identity or update organization metadata through a validated draft;
   * invalid category parenting is rejected during commit.
   * 通过验证草稿规范化标签标识或更新组织元数据；非法分类父级在提交时被拒绝。
   */
  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name")).trim();
    if (!name) return;
    run(() =>
      updateLibrary((next) => {
        if (section === "tags") {
          const existing = next.tags.find((t) => t.id === selected);
          const tag = ensureTag(next, name);
          if (existing && tag.id !== selected)
            mergeTags(next, selected, tag.id);
          else if (existing) {
            existing.name = name.replace(/\s+/g, " ");
            existing.normalizedName = existing.name.toLowerCase();
          }
        } else if (section === "collections") {
          const c = next.collections.find((c) => c.id === selected);
          if (c) {
            c.name = name;
            c.updatedAt = now();
          } else
            next.collections.push({
              id: uid(),
              name,
              order: next.collections.length,
              createdAt: now(),
              updatedAt: now(),
            });
        } else {
          const spaceId = String(form.get("space"));
          const parentId = String(form.get("parent") ?? "") || null;
          const c = next.categories.find((c) => c.id === selected);
          const data = {
            spaceId,
            parentId,
            name: {
              en: name,
              zh: String(form.get("zh") ?? "").trim() || undefined,
            },
          };
          if (c) Object.assign(c, data);
          else
            next.categories.push({
              id: uid(),
              ...data,
              order: next.categories.length,
            });
        }
      }),
    );
  }
  const selectedCategory = db.categories.find((c) => c.id === selected);
  return (
    <Modal
      title={t("lib.manage")}
      close={close}
      fixedHeight
      scrollResetKey={section}
      subHeader={
        <div className="rl-toolbar">
          {["categories", "tags", "collections"].map((s) => (
            <button
              key={s}
              aria-pressed={section === s}
              onClick={() => {
                setSection(s);
                setSelected("");
                setTarget("");
                setConfirm(false);
              }}
            >
              {t("lib." + s)}
            </button>
          ))}
        </div>
      }
    >
      <div className="rl-form">
        <input
          type="search"
          aria-label={t("lib.search")}
          placeholder={t("lib.search")}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="rl-manager-list">
          {items
            .filter((x) => x.name.toLowerCase().includes(query.toLowerCase()))
            .map((x) => (
              <button
                key={x.id}
                aria-pressed={selected === x.id}
                onClick={() => {
                  setSelected(x.id);
                  setConfirm(false);
                }}
              >
                {x.name}
                <small>{x.count}</small>
              </button>
            ))}
        </div>
        <button
          onClick={() => {
            setSelected("");
            setConfirm(false);
          }}
        >
          {t("lib.create")}
        </button>
        <form key={section + selected} onSubmit={save} className="rl-form">
          <label>
            {t("lib.name")}
            <input
              name="name"
              required
              defaultValue={
                section === "categories"
                  ? selectedCategory?.name.en
                  : items.find((x) => x.id === selected)?.name
              }
            />
          </label>
          {section === "categories" && (
            <>
              <label>
                {t("lib.chineseName")}
                <input name="zh" defaultValue={selectedCategory?.name.zh} />
              </label>
              <label>
                {t("lib.spaces")}
                <select name="space" defaultValue={selectedCategory?.spaceId}>
                  {db.spaces.map((s) => (
                    <option key={s.id} value={s.id}>
                      {i18n.resolvedLanguage === "zh-CN"
                        ? s.name.zh
                        : s.name.en}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                {t("lib.parent")}
                <select
                  name="parent"
                  defaultValue={selectedCategory?.parentId ?? ""}
                >
                  <option value="">{t("lib.root")}</option>
                  {db.categories
                    .filter((c) => c.id !== selected)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {categoryPath(db, c.id)}
                      </option>
                    ))}
                </select>
              </label>
            </>
          )}
          <button className="rl-primary">{t("lib.save")}</button>
        </form>
        {selected && (
          <>
            <div className="rl-toolbar">
              <button onClick={() => setConfirm(true)}>
                {t("lib.delete")}
              </button>
              {section === "collections" && (
                <>
                  <button
                    onClick={() =>
                      run(() =>
                        updateLibrary((next) => {
                          const sorted = next.collections.sort(
                            (a, b) => a.order - b.order,
                          );
                          const index = sorted.findIndex(
                            (c) => c.id === selected,
                          );
                          if (index > 0)
                            [sorted[index], sorted[index - 1]] = [
                              sorted[index - 1],
                              sorted[index],
                            ];
                          sorted.forEach((c, i) => (c.order = i));
                        }),
                      )
                    }
                  >
                    {t("lib.moveUp")}
                  </button>
                  <button
                    onClick={() =>
                      run(() =>
                        updateLibrary((next) => {
                          const sorted = next.collections.sort(
                            (a, b) => a.order - b.order,
                          );
                          const index = sorted.findIndex(
                            (c) => c.id === selected,
                          );
                          if (index < sorted.length - 1)
                            [sorted[index], sorted[index + 1]] = [
                              sorted[index + 1],
                              sorted[index],
                            ];
                          sorted.forEach((c, i) => (c.order = i));
                        }),
                      )
                    }
                  >
                    {t("lib.moveDown")}
                  </button>
                </>
              )}
            </div>
            {section === "tags" && (
              <label>
                {t("lib.mergeInto")}
                <select
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                >
                  <option value="">{t("lib.select")}</option>
                  {db.tags
                    .filter((x) => x.id !== selected)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                </select>
                <button
                  disabled={!target}
                  onClick={() =>
                    run(() => {
                      updateLibrary((next) =>
                        mergeTags(next, selected, target),
                      );
                      setSelected("");
                    })
                  }
                >
                  {t("lib.merge")}
                </button>
              </label>
            )}
            {confirm && (
              <div role="alert">
                <p>{t("lib.confirmOrganizationDelete")}</p>
                <button
                  onClick={() =>
                    run(() => {
                      updateLibrary((next) => {
                        if (section === "categories")
                          removeCategory(next, selected);
                        else if (section === "collections")
                          removeCollection(next, selected);
                        else {
                          next.tags = next.tags.filter(
                            (x) => x.id !== selected,
                          );
                          next.tagRelations = next.tagRelations.filter(
                            (x) => x.tagId !== selected,
                          );
                        }
                      });
                      setSelected("");
                      setConfirm(false);
                    })
                  }
                >
                  {t("lib.confirm")}
                </button>
                <button onClick={() => setConfirm(false)}>
                  {t("lib.cancel")}
                </button>
              </div>
            )}
          </>
        )}
        {error && (
          <p role="alert">
            {t("lib.operationFailed")} {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
