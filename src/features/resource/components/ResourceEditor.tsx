/**
 * @file Edit resource metadata and replace its association sets; local files are staged
 * before repository commit and cleaned up on failure.
 *
 * 编辑资源元数据并替换其关联集合；本地文件在仓库提交前暂存，失败后清理。
 */
import { useState } from "react";
import { useResourceTranslation } from "../useResourceTranslation";
import { Modal } from "./Modal";
import type { Library, Resource, ResourceStatus, ResourceType } from "../types";
import { ensureTag, now, stableId, uid } from "../domain";
import { normalizeUrl } from "../bookmarkParser";
import { deleteFile, storeFile, updateLibrary } from "../repository";
import { categoryPath, resourceTypes } from "../presentation";
/**
 * Edit an existing resource or create one when resource is omitted. db supplies current
 * choices/duplicate checks; close runs after success or cancel. Save replaces
 * category/tag/collection/favorite membership and uses per-space Inbox when needed.
 *
 * resource 省略时新建，否则编辑已有资源。db 提供选项及重复检查，成功或取消后调用 close。保存替换分类、标签、集合及收藏归属，必要时使用各空间收件箱。
 */
export function ResourceEditor({
  db,
  resource,
  close,
}: {
  db: Library;
  resource?: Resource;
  close: () => void;
}) {
  const { t, i18n } = useResourceTranslation();
  const [type, setType] = useState<ResourceType>(resource?.type ?? "website");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [spaceIds, setSpaceIds] = useState<string[]>([
    ...new Set(
      db.categoryRelations
        .filter((x) => x.resourceId === resource?.id)
        .map((x) => db.categories.find((c) => c.id === x.categoryId)!.spaceId),
    ),
  ]);
  const [categoryIds, setCategoryIds] = useState(
    db.categoryRelations
      .filter((x) => x.resourceId === resource?.id)
      .map((x) => x.categoryId),
  );
  const [file, setFile] = useState<File>();
  const label = (v: { en: string; zh?: string }) =>
    i18n.resolvedLanguage === "zh-CN" ? (v.zh ?? v.en) : v.en;
  /*
   * Validate title/reference/URL uniqueness, stage new file bytes, then replace
   * metadata/relations in one repository draft. A commit failure removes staged bytes
   * best-effort.
   * 验证标题、引用及 URL 唯一性，暂存新文件后在单个仓库草稿中替换元数据与关系；提交失败时尽力移除暂存内容。
   */
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    let stagedFile: string | undefined;
    try {
      const title = String(form.get("title")).trim();
      const url = String(form.get("url") ?? "").trim();
      const normalized = url ? normalizeUrl(url) : undefined;
      if (
        !title ||
        (url && !normalized) ||
        (!url && !file && !resource?.fileRef)
      )
        throw new Error(t("lib.invalidResource"));
      if (
        normalized &&
        db.resources.some(
          (r) =>
            r.id !== resource?.id &&
            r.url &&
            normalizeUrl(r.url) === normalized,
        )
      )
        throw new Error(t("lib.duplicateUrl"));
      const id =
        resource?.id ?? (normalized ? stableId("url:", normalized) : uid());
      let fileRef = resource?.fileRef;
      if (file) {
        const key = uid();
        await storeFile(key, file);
        stagedFile = key;
        fileRef = "idb:" + key;
      }
      updateLibrary((next) => {
        const r: Resource = {
          ...resource,
          id,
          title,
          url: url || undefined,
          fileRef,
          description: String(form.get("description") ?? ""),
          type,
          status: String(form.get("status")) as ResourceStatus,
          createdAt: resource?.createdAt ?? now(),
          updatedAt: now(),
          visitCount: resource?.visitCount ?? 0,
        };
        if (type === "font")
          r.font = {
            family: String(form.get("fontFamily") || title),
            style: String(form.get("fontStyle") || "normal"),
            weight: Number(form.get("fontWeight")) || 400,
            format:
              file?.name.split(".").pop() ?? resource?.font?.format ?? "woff2",
            license: String(form.get("license") ?? ""),
          };
        next.resources = [...next.resources.filter((x) => x.id !== id), r];
        const cats = categoryIds.filter((cid) =>
          spaceIds.includes(next.categories.find((c) => c.id === cid)!.spaceId),
        );
        /*
         * A space is represented through category membership; create/reuse its Inbox if the user
         * selects no category in that space.
         * 空间通过分类归属体现；用户在已选空间内未选择分类时创建或复用收件箱。
         */
        for (const spaceId of spaceIds)
          if (
            !cats.some(
              (cid) =>
                next.categories.find((c) => c.id === cid)?.spaceId === spaceId,
            )
          ) {
            const cid = stableId("inbox:", spaceId);
            if (!next.categories.some((c) => c.id === cid))
              next.categories.push({
                id: cid,
                spaceId,
                parentId: null,
                name: { en: "Inbox", zh: "收件箱" },
                order: 999,
              });
            cats.push(cid);
          }
        next.categoryRelations = [
          ...next.categoryRelations.filter((x) => x.resourceId !== id),
          ...cats.map((categoryId, order) => ({
            resourceId: id,
            categoryId,
            order,
          })),
        ];
        next.tagRelations = [
          ...next.tagRelations.filter((x) => x.resourceId !== id),
          ...[
            ...new Set(
              String(form.get("tags") ?? "")
                .split(",")
                .filter((x) => x.trim())
                .map((x) => ensureTag(next, x).id),
            ),
          ].map((tagId) => ({ resourceId: id, tagId })),
        ];
        next.collectionRelations = [
          ...next.collectionRelations.filter((x) => x.resourceId !== id),
          ...form
            .getAll("collections")
            .map((collectionId, order) => ({
              resourceId: id,
              collectionId: String(collectionId),
              order,
            })),
        ];
        next.favorites = next.favorites.filter(
          (f) => f.entityType !== "resource" || f.entityId !== id,
        );
        if (form.has("favorite"))
          next.favorites.push({
            entityType: "resource",
            entityId: id,
            createdAt: now(),
          });
        if (!resource)
          next.sources.push({
            id: uid(),
            resourceId: id,
            sourceType: "custom",
          });
      });
      stagedFile = undefined;
      close();
    } catch (e) {
      if (stagedFile)
        await deleteFile(stagedFile).catch(() => {
          /*
           * Metadata was not committed; cleanup is best-effort. 元数据尚未提交，清理尽力执行。
           */
        });
      setError(String(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={t(resource ? "lib.edit" : "lib.add")} close={close}>
      <form onSubmit={submit} className="rl-form">
        <label>
          {t("lib.name")}
          <input name="title" required defaultValue={resource?.title} />
        </label>
        <label>
          {t("lib.url")}
          <input
            name="url"
            type="url"
            defaultValue={resource?.url}
            placeholder="https://"
          />
        </label>
        <label>
          {t("lib.type")}
          <select
            value={type}
            onChange={(e) => setType(e.target.value as ResourceType)}
          >
            {resourceTypes.map((x) => (
              <option key={x} value={x}>
                {t("lib.type." + x)}
              </option>
            ))}
          </select>
        </label>
        {(type === "file" || type === "font") && (
          <label>
            {t("lib.localFile")}
            <input
              type="file"
              accept={type === "font" ? ".woff,.woff2,.ttf,.otf" : undefined}
              onChange={(e) => setFile(e.target.files?.[0])}
            />
            <small>{t("lib.filePrivacy")}</small>
            {resource?.fileRef && <small>{resource.fileRef}</small>}
          </label>
        )}
        {type === "font" && (
          <div className="rl-form-grid">
            <label>
              {t("lib.fontFamily")}
              <input name="fontFamily" defaultValue={resource?.font?.family} />
            </label>
            <label>
              {t("lib.fontStyle")}
              <input name="fontStyle" defaultValue={resource?.font?.style} />
            </label>
            <label>
              {t("lib.fontWeight")}
              <input
                type="number"
                name="fontWeight"
                min="1"
                max="1000"
                defaultValue={resource?.font?.weight ?? 400}
              />
            </label>
            <label>
              {t("lib.license")}
              <input name="license" defaultValue={resource?.font?.license} />
            </label>
          </div>
        )}
        <label>
          {t("lib.descriptionField")}
          <textarea name="description" defaultValue={resource?.description} />
        </label>
        <fieldset>
          <legend>{t("lib.spaces")}</legend>
          {db.spaces.map((s) => (
            <label className="rl-check" key={s.id}>
              <input
                type="checkbox"
                checked={spaceIds.includes(s.id)}
                onChange={(e) => {
                  setSpaceIds(
                    e.target.checked
                      ? [...spaceIds, s.id]
                      : spaceIds.filter((x) => x !== s.id),
                  );
                }}
              />
              {label(s.name)}
            </label>
          ))}
        </fieldset>
        <label>
          {t("lib.categories")}
          <select
            multiple
            value={categoryIds}
            onChange={(e) =>
              setCategoryIds([...e.target.selectedOptions].map((o) => o.value))
            }
          >
            {db.categories
              .filter((c) => spaceIds.includes(c.spaceId))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {label(db.spaces.find((s) => s.id === c.spaceId)!.name)} /{" "}
                  {categoryPath(db, c.id, i18n.resolvedLanguage === "zh-CN")}
                </option>
              ))}
          </select>
          <small>{t("lib.multiSelect")}</small>
        </label>
        <label>
          {t("lib.tags")}
          <input
            name="tags"
            list="rl-tag-options"
            defaultValue={db.tagRelations
              .filter((x) => x.resourceId === resource?.id)
              .map((x) => db.tags.find((t) => t.id === x.tagId)!.name)
              .join(", ")}
          />
          <small>{t("lib.commaSeparated")}</small>
          <datalist id="rl-tag-options">
            {db.tags.map((tag) => (
              <option key={tag.id}>{tag.name}</option>
            ))}
          </datalist>
        </label>
        <fieldset>
          <legend>{t("lib.collections")}</legend>
          {db.collections.map((c) => (
            <label className="rl-check" key={c.id}>
              <input
                name="collections"
                type="checkbox"
                value={c.id}
                defaultChecked={db.collectionRelations.some(
                  (x) =>
                    x.resourceId === resource?.id && x.collectionId === c.id,
                )}
              />
              {c.name}
            </label>
          ))}
        </fieldset>
        <label>
          {t("lib.status")}
          <select name="status" defaultValue={resource?.status ?? "active"}>
            {["active", "read-later", "archived"].map((x) => (
              <option key={x} value={x}>
                {t("lib.status." + x)}
              </option>
            ))}
          </select>
        </label>
        <label className="rl-check">
          <input
            name="favorite"
            type="checkbox"
            defaultChecked={db.favorites.some(
              (f) => f.entityType === "resource" && f.entityId === resource?.id,
            )}
          />
          {t("lib.favorites")}
        </label>
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" onClick={close}>
            {t("lib.cancel")}
          </button>
          <button className="rl-primary" disabled={busy}>
            {t("lib.save")}
          </button>
        </footer>
      </form>
    </Modal>
  );
}
