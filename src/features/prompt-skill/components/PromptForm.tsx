import { useId, useRef, useState } from "react";
import { Modal } from "../../resource/components/Modal";
import type { PromptResource, PromptSkillTask } from "../types";
import { categories } from "../data/categories";
import { inputTypes } from "../data/inputTypes";
import { outputTypes } from "../data/outputTypes";
import { models } from "../data/models";
import { useCases } from "../data/useCases";
import { styles } from "../data/styles";
import { validateResource, extractVariables } from "../domain";
import { isValidSourceUrl } from "../utils/sourceUrl";
import { mediaStore } from "../storage";
import { usePromptSkillTranslation } from "../i18n";
/** Structured optional fields preserve imported data and expose the complete schema.
 * 结构化可选字段完整保留导入数据，并允许维护全部数据模型。 */
export function PromptForm({
  prompt,
  close,
  save,
  typeControl,
  onDraft,
  embedded = false,
}: {
  embedded?: boolean;
  typeControl?: React.ReactNode;
  onDraft?: (p: PromptResource) => void;
  prompt: PromptResource;
  close: () => void;
  save: (p: PromptResource) => void;
}) {
  const { label, localized } = usePromptSkillTranslation();
  const [p, setP] = useState(prompt);
  const update = (next: PromptResource) => { setP(next); onDraft?.(next); };
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [sourceInvalid, setSourceInvalid] = useState(false);
  const sourceId = useId();
  const sourceInput = useRef<HTMLInputElement>(null);
  const [json, setJson] = useState({
    variables: JSON.stringify(prompt.variables ?? [], null, 2),
    parameters: JSON.stringify(prompt.parameters ?? {}, null, 2),
    media: JSON.stringify(prompt.media ?? [], null, 2),
  });
  const text = (
    key:
      | "title"
      | "titleZh"
      | "description"
      | "descriptionZh"
      | "prompt"
      | "negativePrompt"
      | "inputInstructions"
      | "outputInstructions"
      | "exampleOutput"
      | "notes"
      | "usage",
    required = false,
  ) => (
    <label className="ip-field" key={key}>
      {label(key)}
      {[
        "prompt",
        "negativePrompt",
        "exampleOutput",
        "notes",
        "inputInstructions",
        "outputInstructions",
        "description",
        "descriptionZh",
      ].includes(key) ? (
        <textarea
          required={required}
          rows={key === "prompt" ? 8 : 3}
          value={p[key] ?? ""}
          onChange={(e) => update({ ...p, [key]: e.target.value })}
        />
      ) : (
        <input
          required={required}
          type="text"
          value={p[key] ?? ""}
          onChange={(e) => update({ ...p, [key]: e.target.value })}
        />
      )}
    </label>
  );
  async function upload(files: FileList | null) {
    if (!files) return;
    setBusy(true);
    setError("");
    try {
      const media = JSON.parse(json.media) as NonNullable<PromptResource["media"]>;
      for (const file of files) {
        if (
          !["image/png", "image/jpeg", "image/webp", "image/gif"].includes(
            file.type,
          )
        )
          throw new Error("Invalid image");
        const id = crypto.randomUUID();
        await mediaStore(id, file);
        media.push({ id, role: "example", src: "idb:" + id, alt: file.name });
      }
      setJson({ ...json, media: JSON.stringify(media, null, 2) });
    } catch {
      setError(label("error"));
    } finally {
      setBusy(false);
    }
  }
  const Shell = embedded ? InlineEditor : Modal;
  return (
    <Shell title={label("edit")} close={close}>
      <form
        className="ip-editor"
        onSubmit={(e) => {
          e.preventDefault();
          // Validate the optional link before generic JSON/schema checks for precise feedback.
          // 先校验可选来源链接，再校验 JSON 和模型，以提供明确字段错误。
          if (p.sourceUrl?.trim() && !isValidSourceUrl(p.sourceUrl)) {
            setSourceInvalid(true);
            sourceInput.current?.focus();
            return;
          }
          setSourceInvalid(false);
          try {
            const definitions = JSON.parse(json.variables);
            if (!Array.isArray(definitions))
              throw new Error("Invalid variables");
            const candidate = validateResource({
              ...p,
              variables: extractVariables(p.prompt, definitions),
              parameters: JSON.parse(json.parameters),
              media: JSON.parse(json.media),
              updatedAt: new Date().toISOString(),
            });
            if (candidate.type === "prompt") save(candidate);
          } catch {
            setError(label("invalid"));
          }
        }}
      >
        {typeControl}
        {text("title", true)}
        {text("titleZh")}
        {text("description")}
        {text("descriptionZh")}
        <label className="ip-field">
          {label("task")}
          <select
            value={p.task}
            onChange={(e) => {
              const task = e.target.value as PromptSkillTask;
              update({
                ...p,
                task,
                categoryId: categories.find((c) => c.id === task)!.children[0]
                  .id,
              });
            }}
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {localized(c)}
              </option>
            ))}
          </select>
        </label>
        <label className="ip-field">
          {label("category")}
          <select
            value={p.categoryId}
            onChange={(e) => update({ ...p, categoryId: e.target.value })}
          >
            {categories
              .find((c) => c.id === p.task)!
              .children.map((c) => (
                <option key={c.id} value={c.id}>
                  {localized(c)}
                </option>
              ))}
          </select>
        </label>
        {(
          ["useCases", "styles", "models", "inputTypes", "outputTypes"] as const
        ).map((key) => (
          <fieldset key={key}>
            <legend>{label(key)}</legend>
            <div className="ip-checks">
              {{ useCases, styles, models, inputTypes, outputTypes }[key].map(
                (v) => (
                  <label key={v.id}>
                    <input
                      type="checkbox"
                      checked={(p[key] ?? []).includes(v.id)}
                      onChange={(e) =>
                        update({
                          ...p,
                          [key]: e.target.checked
                            ? [...(p[key] ?? []), v.id]
                            : (p[key] ?? []).filter((id) => id !== v.id),
                        })
                      }
                    />
                    {localized(v)}
                  </label>
                ),
              )}
            </div>
          </fieldset>
        ))}
        <label className="ip-field">
          {label("tags")}
          <input
            value={p.tags.join(", ")}
            onChange={(e) =>
              update({
                ...p,
                tags: e.target.value
                  .split(",")
                  .map((s) => s.trim())
                  .filter(Boolean),
              })
            }
          />
        </label>
        <label className="ip-field">
          {label("language")}
          <input
            value={p.language ?? ""}
            onChange={(e) => update({ ...p, language: e.target.value })}
          />
        </label>
        {text("prompt", true)}
        {text("negativePrompt")}
        {text("inputInstructions")}
        {text("outputInstructions")}
        <label>
          <input
            type="checkbox"
            checked={p.isTemplate ?? false}
            onChange={(e) => update({ ...p, isTemplate: e.target.checked })}
          />
          {label("isTemplate")}
        </label>
        <p>{label("editorHelp")}</p>
        {(["variables", "parameters", "media"] as const).map((key) => (
          <label className="ip-field" key={key}>
            {label(key === "media" ? "mediaJson" : key + "Json")}
            <textarea
              rows={5}
              value={json[key]}
              onChange={(e) => setJson({ ...json, [key]: e.target.value })}
            />
          </label>
        ))}
        <label className="ip-field">
          {label("upload")}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            multiple
            disabled={busy}
            onChange={(e) => void upload(e.target.files)}
          />
        </label>
        {text("exampleOutput")}
        {text("notes")}
        {text("usage")}
        <div className="ip-field">
          <label htmlFor={sourceId}>{label("sourceUrl")}</label>
          <input
            id={sourceId}
            ref={sourceInput}
            type="url"
            inputMode="url"
            placeholder="https://example.com"
            value={p.sourceUrl ?? ""}
            aria-invalid={sourceInvalid || undefined}
            aria-describedby={`${sourceId}-hint${sourceInvalid ? ` ${sourceId}-error` : ""}`}
            onChange={(e) => {
              const sourceUrl = e.target.value.trim();
              update({ ...p, sourceUrl });
              if (!sourceUrl || isValidSourceUrl(sourceUrl))
                setSourceInvalid(false);
            }}
            onBlur={() =>
              setSourceInvalid(
                Boolean(p.sourceUrl?.trim() && !isValidSourceUrl(p.sourceUrl)),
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
        {error && <p role="alert">{error}</p>}
        <div className="ip-row">
          <button type="button" onClick={close}>
            {label("cancel")}
          </button>
          <button disabled={busy} type="submit">
            {label("save")}
          </button>
        </div>
      </form>
    </Shell>
  );
}

function InlineEditor({children}: {children: React.ReactNode; title: string; close: () => void}) { return <>{children}</>; }
