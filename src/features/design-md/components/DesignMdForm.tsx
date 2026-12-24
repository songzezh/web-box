/**
 * @file Create and edit modal form for Design.md records with Markdown import and
 * extensible mode selection.
 *
 * Design.md 文档创建/编辑表单：支持基础模式选择（可扩展）、分类、标签、来源链接校验、
 * 基础模板填充与 Markdown 文件导入。
 */
import { useId, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { parseDesignMdToSpec } from "../../../utils/designTokens";
import { buildTypographyRouteStateFromDesignMd } from "../../../utils/typography/designMdBridge";
import type { FrontendSpecsRouteState } from "../../../types/designTokens";
import { Modal } from "../../resource/components/Modal";
import { importMarkdown } from "../../prompt-skill/markdownFile";
import { isValidSourceUrl } from "../../prompt-skill/utils/sourceUrl";
import {
  DEFAULT_DESIGN_MD_FILE_NAME,
  designMdCategories,
  designMdStarterTemplate,
  enabledDesignMdModes,
} from "../config";
import { validateDesignMdRecord } from "../domain";
import { useDesignMdTranslation } from "../i18n";
import type { DesignMdMode, DesignMdRecord } from "../types";

export default function DesignMdForm({
  record,
  isNew = false,
  close,
  save,
}: {
  record: DesignMdRecord;
  isNew?: boolean;
  close: () => void;
  save: (record: DesignMdRecord) => boolean | void;
}) {
  const { label, localized } = useDesignMdTranslation();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<DesignMdRecord>(record);
  const [error, setError] = useState("");
  const [sourceInvalid, setSourceInvalid] = useState(false);
  const sourceId = useId();
  const sourceInput = useRef<HTMLInputElement>(null);

  const update = (patch: Partial<DesignMdRecord>) =>
    setDraft((prev) => ({ ...prev, ...patch }));

  return (
    <Modal title={label(isNew ? "createTitle" : "editTitle")} close={close}>
      <form
        className="ip-editor"
        onSubmit={(e) => {
          e.preventDefault();
          if (draft.sourceUrl?.trim() && !isValidSourceUrl(draft.sourceUrl)) {
            setSourceInvalid(true);
            sourceInput.current?.focus();
            return;
          }
          setSourceInvalid(false);
          try {
            const validated = validateDesignMdRecord({
              ...draft,
              updatedAt: new Date().toISOString(),
            });
            save(validated);
          } catch {
            setError(label("invalid"));
          }
        }}
      >
        <label className="ip-field">
          {label("modeLabel")}
          <select
            value={draft.mode}
            onChange={(e) => update({ mode: e.target.value as DesignMdMode })}
          >
            {enabledDesignMdModes.map((mode) => (
              <option key={mode.id} value={mode.id}>
                {label(mode.labelKey)}
              </option>
            ))}
          </select>
        </label>

        <label className="ip-field">
          {label("titleField")}
          <input
            required
            type="text"
            value={draft.title}
            onChange={(e) => update({ title: e.target.value })}
          />
        </label>

        <label className="ip-field">
          {label("description")}
          <input
            type="text"
            value={draft.description ?? ""}
            onChange={(e) => update({ description: e.target.value })}
          />
        </label>

        <label className="ip-field">
          {label("category")}
          <select
            required
            value={draft.categoryId}
            onChange={(e) => update({ categoryId: e.target.value })}
          >
            <option value="">{label("selectCategory")}</option>
            {designMdCategories.map((category) => (
              <option key={category.id} value={category.id}>
                {localized(category)}
              </option>
            ))}
          </select>
        </label>

        <label className="ip-field">
          {label("fileName")}
          <input
            type="text"
            placeholder={DEFAULT_DESIGN_MD_FILE_NAME}
            value={draft.fileName ?? ""}
            onChange={(e) => update({ fileName: e.target.value })}
          />
        </label>

        <div className="ip-field">
          <label htmlFor={sourceId}>{label("sourceUrl")}</label>
          <input
            id={sourceId}
            ref={sourceInput}
            type="url"
            inputMode="url"
            placeholder="https://example.com"
            value={draft.sourceUrl ?? ""}
            aria-invalid={sourceInvalid || undefined}
            aria-describedby={`${sourceId}-hint${sourceInvalid ? ` ${sourceId}-error` : ""}`}
            onChange={(e) => {
              const sourceUrl = e.target.value.trim();
              update({ sourceUrl });
              if (!sourceUrl || isValidSourceUrl(sourceUrl))
                setSourceInvalid(false);
            }}
            onBlur={() =>
              setSourceInvalid(
                Boolean(
                  draft.sourceUrl?.trim() && !isValidSourceUrl(draft.sourceUrl),
                ),
              )
            }
            onInvalid={(e) => {
              e.preventDefault();
              setSourceInvalid(true);
              e.currentTarget.focus();
            }}
          />
          <small id={`${sourceId}-hint`}>{label("sourceUrlHint")}</small>
          {sourceInvalid && (
            <p id={`${sourceId}-error`} role="alert">
              {label("invalidSourceUrl")}
            </p>
          )}
        </div>

        <label className="ip-field">
          {label("tags")}
          <input
            type="text"
            value={draft.tags.join(", ")}
            onChange={(e) =>
              update({
                tags: e.target.value
                  .split(",")
                  .map((item) => item.trim())
                  .filter(Boolean),
              })
            }
          />
        </label>

        <div className="dm-content-actions">
          <button
            type="button"
            onClick={() => {
              if (
                !draft.content.trim() ||
                window.confirm(label("replaceContent"))
              ) {
                update({ content: designMdStarterTemplate });
              }
            }}
          >
            {label("useTemplate")}
          </button>
          <button
            type="button"
            disabled={!draft.content.trim()}
            onClick={() => {
              const sourceTitle = draft.title.trim() || "Design.md";
              const state: FrontendSpecsRouteState = {
                designSpec: parseDesignMdToSpec(draft.content, sourceTitle),
                sourceTitle,
              };
              close();
              navigate("/dev/frontend-specs", { state });
            }}
          >
            {label("verifyInSpecs")}
          </button>
          <button
            type="button"
            disabled={!draft.content.trim()}
            onClick={() => {
              const sourceTitle = draft.title.trim() || "Design.md";
              const isPreset =
                draft.tags.includes("preset") ||
                draft.tags.includes("readonly");
              const state = buildTypographyRouteStateFromDesignMd({
                specId: draft.id,
                specName: sourceTitle,
                content: draft.content,
                isPreset,
              });
              close();
              navigate("/design/typography", { state });
            }}
          >
            {label("tuneInTypography")}
          </button>
        </div>

        <label className="ip-field">
          {label("content")}
          <textarea
            required
            rows={18}
            placeholder={label("contentPlaceholder")}
            value={draft.content}
            onChange={(e) => update({ content: e.target.value })}
          />
        </label>

        <label className="ip-field">
          {label("importMarkdown")}
          <input
            type="file"
            accept=".md,.markdown"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                const imported = await importMarkdown(file);
                update({
                  fileName: imported.fileName,
                  content: imported.content,
                });
                setError("");
              } catch (err) {
                setError(err instanceof Error ? err.message : label("invalid"));
              }
            }}
          />
        </label>

        <label className="ip-field">
          {label("notes")}
          <textarea
            rows={3}
            value={draft.notes ?? ""}
            onChange={(e) => update({ notes: e.target.value })}
          />
        </label>

        {error && <p role="alert">{error}</p>}

        <div className="ip-row">
          <button type="button" onClick={close}>
            {label("cancel")}
          </button>
          <button type="submit">{label("save")}</button>
        </div>
      </form>
    </Modal>
  );
}
