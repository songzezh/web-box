/**
 * @file Fixed-dimension, Zero Layout Shift modal for adding or editing an in-memory resource
 * (or creating a new category / subcategory on the fly).
 *
 * 固定尺寸零抖动模态框：用于在当前会话内存中新增或编辑站点资源及新建分类/子分类。
 */
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import type { ResourceCollection, ResourceLink } from "../../../types/resource.ts";
import type { UpsertResourceInput } from "./workbenchDomain.ts";

export interface ResourceEditorModalProps {
  collections: readonly ResourceCollection[];
  initialCollectionId: string;
  editing?: {
    collectionId: string;
    categoryId: string;
    subCategoryId: string;
    link: ResourceLink;
  };
  isZh: boolean;
  onSave: (input: UpsertResourceInput) => string | null;
  onClose: () => void;
}

const NEW_OPTION = "__new__";

export function ResourceEditorModal({
  collections,
  initialCollectionId,
  editing,
  isZh,
  onSave,
  onClose,
}: ResourceEditorModalProps) {
  const defaultColId =
    editing?.collectionId ??
    (collections.some((c) => c.id === initialCollectionId)
      ? initialCollectionId
      : collections[0]?.id ?? "");

  const [collectionId, setCollectionId] = useState(defaultColId);
  const currentCol = collections.find((c) => c.id === collectionId) ?? collections[0];

  const [categoryId, setCategoryId] = useState(
    editing?.categoryId ?? currentCol?.categories[0]?.id ?? NEW_OPTION,
  );
  const [newCategoryName, setNewCategoryName] = useState("");

  const currentCat = currentCol?.categories.find((c) => c.id === categoryId);
  const [subCategoryId, setSubCategoryId] = useState(
    editing?.subCategoryId ?? currentCat?.subCategories[0]?.id ?? NEW_OPTION,
  );
  const [newSubCategoryName, setNewSubCategoryName] = useState("");

  const [title, setTitle] = useState(editing?.link.title ?? "");
  const [url, setUrl] = useState(editing?.link.url ?? "");
  const [description, setDescription] = useState(editing?.link.description ?? "");
  const [tagsText, setTagsText] = useState((editing?.link.tags ?? []).join(", "));
  const [error, setError] = useState("");

  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    titleInputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleCollectionChange = (nextColId: string) => {
    setCollectionId(nextColId);
    const nextCol = collections.find((c) => c.id === nextColId);
    const firstCat = nextCol?.categories[0];
    setCategoryId(firstCat?.id ?? NEW_OPTION);
    setSubCategoryId(firstCat?.subCategories[0]?.id ?? NEW_OPTION);
  };

  const handleCategoryChange = (nextCatId: string) => {
    setCategoryId(nextCatId);
    if (nextCatId === NEW_OPTION) {
      setSubCategoryId(NEW_OPTION);
    } else {
      const cat = currentCol?.categories.find((c) => c.id === nextCatId);
      setSubCategoryId(cat?.subCategories[0]?.id ?? NEW_OPTION);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const tags = tagsText
      .split(/[,，]/)
      .map((t) => t.trim())
      .filter(Boolean);

    const err = onSave({
      collectionId,
      categoryId: categoryId === NEW_OPTION ? undefined : categoryId,
      newCategoryName: categoryId === NEW_OPTION ? newCategoryName : undefined,
      subCategoryId: subCategoryId === NEW_OPTION ? undefined : subCategoryId,
      newSubCategoryName: subCategoryId === NEW_OPTION ? newSubCategoryName : undefined,
      linkId: editing?.link.id,
      title,
      url,
      description,
      tags,
    });

    if (err === "INVALID_TITLE") {
      setError(isZh ? "请输入站点名称。" : "Please enter a site title.");
      return;
    }
    if (err === "INVALID_URL") {
      setError(
        isZh
          ? "请输入有效的 http:// 或 https:// 网址。"
          : "Please enter a valid http:// or https:// URL.",
      );
      return;
    }
    onClose();
  };

  return (
    <div
      className="rw-modal-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="rw-modal-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rw-editor-title"
      >
        <div className="rw-modal-header">
          <h2 id="rw-editor-title">
            {editing
              ? isZh
                ? "编辑资源"
                : "Edit Resource"
              : isZh
                ? "添加资源"
                : "Add Resource"}
          </h2>
          <button
            type="button"
            className="rw-sidebar-icon-btn"
            aria-label={isZh ? "关闭" : "Close"}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <form id="rw-editor-form" className="rw-modal-body" onSubmit={handleSubmit}>
          <div className="rw-field">
            <label htmlFor="rw-col-select">{isZh ? "目标空间" : "Workspace"}</label>
            <select
              id="rw-col-select"
              value={collectionId}
              onChange={(e) => handleCollectionChange(e.target.value)}
            >
              {collections.map((col) => (
                <option key={col.id} value={col.id}>
                  {col.name}
                </option>
              ))}
            </select>
          </div>

          <div className="rw-field">
            <label htmlFor="rw-cat-select">{isZh ? "一级分类" : "Category"}</label>
            <select
              id="rw-cat-select"
              value={categoryId}
              onChange={(e) => handleCategoryChange(e.target.value)}
            >
              {(currentCol?.categories ?? []).map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
              <option value={NEW_OPTION}>
                {isZh ? "+ 新建一级分类…" : "+ New Category…"}
              </option>
            </select>
          </div>

          {categoryId === NEW_OPTION && (
            <div className="rw-field">
              <label htmlFor="rw-new-cat">{isZh ? "新分类名称" : "New Category Name"}</label>
              <input
                id="rw-new-cat"
                value={newCategoryName}
                onChange={(e) => setNewCategoryName(e.target.value)}
                placeholder={isZh ? "例如：12 - 自定义 Custom" : "e.g. 12 - Custom"}
              />
            </div>
          )}

          <div className="rw-field">
            <label htmlFor="rw-sub-select">{isZh ? "二级子分类" : "Subcategory"}</label>
            <select
              id="rw-sub-select"
              value={subCategoryId}
              onChange={(e) => setSubCategoryId(e.target.value)}
            >
              {(currentCat?.subCategories ?? []).map((sub) => (
                <option key={sub.id} value={sub.id}>
                  {sub.name}
                </option>
              ))}
              <option value={NEW_OPTION}>
                {isZh ? "+ 新建二级子分类…" : "+ New Subcategory…"}
              </option>
            </select>
          </div>

          {subCategoryId === NEW_OPTION && (
            <div className="rw-field">
              <label htmlFor="rw-new-sub">{isZh ? "新子分类名称" : "New Subcategory Name"}</label>
              <input
                id="rw-new-sub"
                value={newSubCategoryName}
                onChange={(e) => setNewSubCategoryName(e.target.value)}
                placeholder={isZh ? "例如：常用工具 Tools" : "e.g. Tools"}
              />
            </div>
          )}

          <div className="rw-field">
            <label htmlFor="rw-title-input">{isZh ? "站点名称 *" : "Site Title *"}</label>
            <input
              ref={titleInputRef}
              id="rw-title-input"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setError("");
              }}
              placeholder={isZh ? "例如：MDN Web Docs" : "e.g. MDN Web Docs"}
              required
            />
          </div>

          <div className="rw-field">
            <label htmlFor="rw-url-input">{isZh ? "网址 URL *" : "URL *"}</label>
            <input
              id="rw-url-input"
              type="url"
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setError("");
              }}
              placeholder="https://example.com/"
              required
            />
          </div>

          <div className="rw-field">
            <label htmlFor="rw-desc-input">{isZh ? "简短说明（可选）" : "Description (optional)"}</label>
            <textarea
              id="rw-desc-input"
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="rw-field">
            <label htmlFor="rw-tags-input">{isZh ? "标签（逗号分隔，可选）" : "Tags (comma-separated, optional)"}</label>
            <input
              id="rw-tags-input"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder={isZh ? "例如：前端, 工具, CSS" : "e.g. frontend, tool, css"}
            />
          </div>

          {error && (
            <p className="rw-form-error" role="alert">
              {error}
            </p>
          )}
        </form>

        <div className="rw-modal-footer">
          <button type="button" className="rw-btn" onClick={onClose}>
            {isZh ? "取消" : "Cancel"}
          </button>
          <button type="submit" form="rw-editor-form" className="rw-btn rw-btn-primary">
            {isZh ? "保存" : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
