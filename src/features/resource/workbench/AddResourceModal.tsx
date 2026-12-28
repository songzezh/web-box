/**
 * @file Fixed-dimension, zero-layout-shift DEV-only Add Resource Modal for
 * Resource Maintenance Mode. Supports cascading Scope -> Category -> SubCategory
 * -> optional TertiaryCategory selection, live http(s) URL & duplicate checks,
 * optional dual-axis metadata, and "Add & Continue" batch entry.
 * Pure in-memory; zero browser storage or external network requests.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ResourceLink, ResourceScope } from "../../../types/resource.ts";
import {
  collectFacetOptions,
  formatBilingualLabel,
} from "./workbenchDomain.ts";
import {
  findDuplicateUrlMatches,
  parseCommaSeparatedList,
  type AddLinkErrorCode,
  type AddResourceInput,
  type AddResourceTarget,
} from "./resourceMaintenanceDomain.ts";

export interface AddResourceModalProps {
  scopes: readonly ResourceScope[];
  initialTarget: Partial<AddResourceTarget> & { scopeId: string };
  onAdd: (
    target: AddResourceTarget,
    input: AddResourceInput,
  ) =>
    | { ok: true; addedLink: ResourceLink }
    | { ok: false; errorCode: AddLinkErrorCode };
  onAddedSuccess: (addedLink: ResourceLink) => void;
  onClose: () => void;
}

function resolveInitialSelection(
  scopes: readonly ResourceScope[],
  initial: Partial<AddResourceTarget> & { scopeId: string },
) {
  const scope = scopes.find((s) => s.id === initial.scopeId) ?? scopes[0];
  const cat =
    scope?.categories.find((c) => c.id === initial.categoryId) ??
    scope?.categories[0];
  const sub =
    cat?.subCategories.find((s) => s.id === initial.subCategoryId) ??
    cat?.subCategories[0];
  const tert = sub?.subCategories?.length
    ? (sub.subCategories.find((t) => t.id === initial.tertiaryCategoryId) ??
      sub.subCategories[0])
    : undefined;

  return {
    scopeId: scope?.id ?? "",
    categoryId: cat?.id ?? "",
    subCategoryId: sub?.id ?? "",
    tertiaryCategoryId: tert?.id ?? "",
  };
}

export function AddResourceModal({
  scopes,
  initialTarget,
  onAdd,
  onAddedSuccess,
  onClose,
}: AddResourceModalProps) {
  const { t, i18n } = useTranslation("resources");
  const isZh = i18n.resolvedLanguage === "zh-CN";

  const initSel = useMemo(
    () => resolveInitialSelection(scopes, initialTarget),
    [scopes, initialTarget],
  );

  const [scopeId, setScopeId] = useState(initSel.scopeId);
  const [categoryId, setCategoryId] = useState(initSel.categoryId);
  const [subCategoryId, setSubCategoryId] = useState(initSel.subCategoryId);
  const [tertiaryCategoryId, setTertiaryCategoryId] = useState(
    initSel.tertiaryCategoryId,
  );

  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [urlTouched, setUrlTouched] = useState(false);
  const [description, setDescription] = useState("");
  const [techStackRaw, setTechStackRaw] = useState("");
  const [toolType, setToolType] = useState("");
  const [tagsRaw, setTagsRaw] = useState("");
  const [submitError, setSubmitError] = useState("");

  const titleInputRef = useRef<HTMLInputElement>(null);

  // Lock background scroll & support Esc to close
  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    titleInputRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose]);

  const selectedScope = useMemo(
    () => scopes.find((s) => s.id === scopeId) ?? scopes[0],
    [scopes, scopeId],
  );

  const selectedCategory = useMemo(
    () =>
      selectedScope?.categories.find((c) => c.id === categoryId) ??
      selectedScope?.categories[0],
    [selectedScope, categoryId],
  );

  const selectedSubCategory = useMemo(
    () =>
      selectedCategory?.subCategories.find((s) => s.id === subCategoryId) ??
      selectedCategory?.subCategories[0],
    [selectedCategory, subCategoryId],
  );

  const tertiaryOptions = selectedSubCategory?.subCategories ?? [];
  const hasTertiaries = tertiaryOptions.length > 0;

  const effectiveTertiaryId = hasTertiaries
    ? (tertiaryOptions.find((t) => t.id === tertiaryCategoryId)?.id ??
      tertiaryOptions[0]?.id ??
      "")
    : "";

  const toolTypeSuggestions = useMemo(() => {
    if (!selectedScope) return [];
    return collectFacetOptions(selectedScope.categories).toolTypes;
  }, [selectedScope]);

  const urlInspection = useMemo(() => {
    if (!selectedScope || !url.trim()) {
      return {
        validUrl: null,
        inTargetCategory: false,
        sameScopePaths: [] as string[],
      };
    }
    return findDuplicateUrlMatches(selectedScope, url, {
      categoryId: selectedCategory?.id,
      subCategoryId: selectedSubCategory?.id,
      tertiaryCategoryId: hasTertiaries ? effectiveTertiaryId : undefined,
    });
  }, [
    selectedScope,
    url,
    selectedCategory?.id,
    selectedSubCategory?.id,
    hasTertiaries,
    effectiveTertiaryId,
  ]);

  const handleScopeChange = (nextScopeId: string) => {
    const nextScope = scopes.find((s) => s.id === nextScopeId);
    const nextCat = nextScope?.categories[0];
    const nextSub = nextCat?.subCategories[0];
    const nextTert = nextSub?.subCategories?.[0];
    setScopeId(nextScopeId);
    setCategoryId(nextCat?.id ?? "");
    setSubCategoryId(nextSub?.id ?? "");
    setTertiaryCategoryId(nextTert?.id ?? "");
    setSubmitError("");
  };

  const handleCategoryChange = (nextCategoryId: string) => {
    const nextCat = selectedScope?.categories.find(
      (c) => c.id === nextCategoryId,
    );
    const nextSub = nextCat?.subCategories[0];
    const nextTert = nextSub?.subCategories?.[0];
    setCategoryId(nextCategoryId);
    setSubCategoryId(nextSub?.id ?? "");
    setTertiaryCategoryId(nextTert?.id ?? "");
    setSubmitError("");
  };

  const handleSubCategoryChange = (nextSubId: string) => {
    const nextSub = selectedCategory?.subCategories.find(
      (s) => s.id === nextSubId,
    );
    const nextTert = nextSub?.subCategories?.[0];
    setSubCategoryId(nextSubId);
    setTertiaryCategoryId(nextTert?.id ?? "");
    setSubmitError("");
  };

  const mapErrorCode = (code: AddLinkErrorCode): string => {
    switch (code) {
      case "empty-title":
        return t("wb.maintainAddErrTitle");
      case "invalid-url":
        return t("wb.maintainAddErrUrl");
      case "duplicate-in-category":
        return t("wb.maintainAddErrDuplicate");
      case "tertiary-required":
        return t("wb.maintainAddErrTertiary");
      default:
        return t("wb.maintainAddErrTarget");
    }
  };

  const submitForm = (keepOpen: boolean) => {
    setUrlTouched(true);
    setSubmitError("");

    if (!selectedScope || !selectedCategory || !selectedSubCategory) {
      setSubmitError(t("wb.maintainAddErrTarget"));
      return;
    }

    const res = onAdd(
      {
        scopeId: selectedScope.id,
        categoryId: selectedCategory.id,
        subCategoryId: selectedSubCategory.id,
        ...(hasTertiaries ? { tertiaryCategoryId: effectiveTertiaryId } : {}),
      },
      {
        title,
        url,
        description,
        techStack: parseCommaSeparatedList(techStackRaw),
        toolType,
        tags: parseCommaSeparatedList(tagsRaw),
      },
    );

    if (!res.ok) {
      setSubmitError(mapErrorCode(res.errorCode));
      return;
    }

    onAddedSuccess(res.addedLink);

    if (keepOpen) {
      setTitle("");
      setUrl("");
      setUrlTouched(false);
      setDescription("");
      setTechStackRaw("");
      setToolType("");
      setTagsRaw("");
      setSubmitError("");
      titleInputRef.current?.focus();
    } else {
      onClose();
    }
  };

  const showInvalidUrlHint =
    urlTouched && url.trim().length > 0 && !urlInspection.validUrl;

  return (
    <div className="rw-modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="rw-add-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="rw-add-resource-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="rw-modal-header">
          <h2 id="rw-add-resource-title">{t("wb.maintainAddModalTitle")}</h2>
          <button
            type="button"
            className="rw-sidebar-icon-btn"
            aria-label={t("lib.close")}
            onClick={onClose}
          >
            <X size={16} />
          </button>
        </div>

        <form
          id="rw-add-resource-form"
          className="rw-modal-body"
          onSubmit={(e) => {
            e.preventDefault();
            submitForm(false);
          }}
          noValidate
        >
          {/* Cascading Scope -> Category -> SubCategory -> optional TertiaryCategory */}
          <div className="rw-add-section">
            <div className="rw-field-row">
              <div className="rw-field">
                <label htmlFor="rw-add-scope">
                  {t("wb.maintainFieldScope")}
                </label>
                <select
                  id="rw-add-scope"
                  value={selectedScope?.id ?? ""}
                  onChange={(e) => handleScopeChange(e.target.value)}
                >
                  {scopes.map((s) => (
                    <option key={s.id} value={s.id}>
                      {formatBilingualLabel(s.name, isZh)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rw-field">
                <label htmlFor="rw-add-category">
                  {t("wb.maintainFieldCategory")}
                </label>
                <select
                  id="rw-add-category"
                  value={selectedCategory?.id ?? ""}
                  onChange={(e) => handleCategoryChange(e.target.value)}
                >
                  {(selectedScope?.categories ?? []).map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rw-field-row">
              <div className="rw-field">
                <label htmlFor="rw-add-subcategory">
                  {t("wb.maintainFieldSubCategory")}
                </label>
                <select
                  id="rw-add-subcategory"
                  value={selectedSubCategory?.id ?? ""}
                  onChange={(e) => handleSubCategoryChange(e.target.value)}
                >
                  {(selectedCategory?.subCategories ?? []).map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>

              {hasTertiaries && (
                <div className="rw-field">
                  <label htmlFor="rw-add-tertiary">
                    {t("wb.maintainFieldTertiary")}
                  </label>
                  <select
                    id="rw-add-tertiary"
                    value={effectiveTertiaryId}
                    onChange={(e) => {
                      setTertiaryCategoryId(e.target.value);
                      setSubmitError("");
                    }}
                  >
                    {tertiaryOptions.map((tert) => (
                      <option key={tert.id} value={tert.id}>
                        {tert.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Required Core Info */}
          <div className="rw-add-section">
            <div className="rw-field">
              <label htmlFor="rw-add-title">
                {t("wb.maintainFieldTitle")} *
              </label>
              <input
                ref={titleInputRef}
                id="rw-add-title"
                type="text"
                required
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  setSubmitError("");
                }}
                placeholder={t("wb.maintainFieldTitlePlaceholder")}
              />
            </div>

            <div className="rw-field">
              <label htmlFor="rw-add-url">{t("wb.maintainFieldUrl")} *</label>
              <input
                id="rw-add-url"
                type="url"
                className="rw-mono-input"
                required
                value={url}
                onBlur={() => setUrlTouched(true)}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setSubmitError("");
                }}
                placeholder="https://example.com/"
              />
              {showInvalidUrlHint && (
                <p className="rw-form-error" role="alert">
                  {t("wb.maintainAddErrUrl")}
                </p>
              )}
              {urlInspection.inTargetCategory && (
                <p className="rw-form-error" role="alert">
                  {t("wb.maintainAddErrDuplicate")}
                </p>
              )}
              {!urlInspection.inTargetCategory &&
                urlInspection.sameScopePaths.length > 0 && (
                  <p className="rw-form-warning">
                    {t("wb.maintainAddWarnSameScope", {
                      path: urlInspection.sameScopePaths[0],
                    })}
                  </p>
                )}
            </div>
          </div>

          {/* Optional Metadata */}
          <div className="rw-add-section">
            <div className="rw-field">
              <label htmlFor="rw-add-desc">
                {t("wb.maintainFieldDescription")}
              </label>
              <input
                id="rw-add-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("wb.maintainFieldDescPlaceholder")}
              />
            </div>

            <div className="rw-field-row">
              <div className="rw-field">
                <label htmlFor="rw-add-techstack">
                  {t("wb.maintainFieldTechStack")}
                </label>
                <input
                  id="rw-add-techstack"
                  type="text"
                  value={techStackRaw}
                  onChange={(e) => setTechStackRaw(e.target.value)}
                  placeholder="React, TypeScript"
                />
              </div>

              <div className="rw-field">
                <label htmlFor="rw-add-tooltype">
                  {t("wb.maintainFieldToolType")}
                </label>
                <input
                  id="rw-add-tooltype"
                  type="text"
                  list="rw-add-tooltype-list"
                  value={toolType}
                  onChange={(e) => setToolType(e.target.value)}
                  placeholder={t("wb.maintainFieldToolTypePlaceholder")}
                />
                {toolTypeSuggestions.length > 0 && (
                  <datalist id="rw-add-tooltype-list">
                    {toolTypeSuggestions.map((opt) => (
                      <option key={opt} value={opt} />
                    ))}
                  </datalist>
                )}
              </div>
            </div>

            <div className="rw-field">
              <label htmlFor="rw-add-tags">{t("wb.maintainFieldTags")}</label>
              <input
                id="rw-add-tags"
                type="text"
                value={tagsRaw}
                onChange={(e) => setTagsRaw(e.target.value)}
                placeholder={t("wb.maintainFieldTagsPlaceholder")}
              />
            </div>
          </div>

          {submitError && (
            <p className="rw-form-error" role="alert">
              {submitError}
            </p>
          )}
        </form>

        <div className="rw-modal-footer">
          <button type="button" className="rw-btn" onClick={onClose}>
            {t("lib.cancel")}
          </button>
          <div className="rw-import-footer-actions">
            <button
              type="button"
              className="rw-btn"
              disabled={urlInspection.inTargetCategory}
              onClick={() => submitForm(true)}
            >
              <Plus size={13} aria-hidden="true" />
              <span>{t("wb.maintainAddAndContinue")}</span>
            </button>
            <button
              type="submit"
              form="rw-add-resource-form"
              className="rw-btn rw-btn-primary"
              disabled={urlInspection.inTargetCategory}
            >
              <Plus size={13} aria-hidden="true" />
              <span>{t("wb.maintainAddSubmit")}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
