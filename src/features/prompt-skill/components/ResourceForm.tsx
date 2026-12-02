import { useState } from "react";
import { Modal } from "../../resource/components/Modal";
import { PromptForm } from "./PromptForm";
import type {
  PromptResource,
  PromptSkillResource,
  SkillResource,
  DesignResource,
  ResourceType,
} from "../types";
import { validateResource } from "../domain";
import { usePromptSkillTranslation } from "../i18n";
import { categoriesFor, domainConfigs } from "../config";
import { importMarkdown } from "../markdownFile";

export const skillTemplate = `---
name: image-quality-assessment
description: Evaluate image quality and provide actionable improvement suggestions.
---

# Image Quality Assessment

## Inputs
- Source image
- Intended usage

## Workflow
1. Inspect resolution and sharpness.
2. Evaluate exposure, color and composition.
3. Generate improvement recommendations.

## Constraints
- Preserve the original visual intent.
- Distinguish defects from stylistic choices.

## Output
Provide technical quality, visual quality, issues and recommendations.

## Quality Checklist
- [ ] Exposure evaluated
- [ ] Sharpness evaluated
- [ ] Color and composition evaluated
`;
/** Separate drafts survive switching types; no silent data loss.
 * 两种类型分别保留草稿，切换不会静默丢失正文。 */
export default function ResourceForm({
  prompt,
  close,
  save,
}: {
  prompt: PromptSkillResource;
  close: () => void;
  save: (p: PromptSkillResource) => void;
}) {
  const { label, localized } = usePromptSkillTranslation();
  const [type, setType] = useState<ResourceType>(prompt.type);
  const [promptDraft, setPromptDraft] = useState<PromptResource>(() =>
    prompt.type === "prompt"
      ? prompt
      : { ...sharedMetadata(prompt), type: "prompt", prompt: "" },
  );
  const [skill, setSkill] = useState<SkillResource | DesignResource>(() =>
    prompt.type === "skill"
      ? prompt
      : { ...sharedMetadata(prompt), type: "skill", content: "" },
  );
  const domain = prompt.domain ?? "image-design";
  const categories = categoriesFor(domain, type);
  const generic = domain === "development" || type !== "prompt";
  const body = type === "prompt" ? promptDraft.prompt : skill.content;
  const draft = type === "prompt" ? promptDraft : skill;
  const updateDraft = (patch: Partial<typeof draft>) => {
    if (type === "prompt")
      setPromptDraft({ ...promptDraft, ...patch } as PromptResource);
    else setSkill({ ...skill, ...patch } as SkillResource | DesignResource);
  };
  const [refs, setRefs] = useState(
    JSON.stringify(skill.references ?? [], null, 2),
  );
  const [error, setError] = useState("");
  const switcher = (
    <label className="ip-field">
      {label("resourceType")}
      <select
        value={type}
        onChange={(e) => {
          const next = e.target.value as ResourceType;
          if (domain === "development") {
            const metadata = {
              ...sharedMetadata(draft),
              categoryId: categoriesFor(domain, next)[0].children.some(
                (c) => c.id === draft.categoryId,
              )
                ? draft.categoryId
                : "",
            };
            if (next === "prompt")
              setPromptDraft({ ...metadata, type: "prompt", prompt: body });
            else setSkill({ ...metadata, type: next, content: body });
            if (!metadata.categoryId) setError(label("selectCategory"));
          }
          setType(next);
        }}
      >
        {domainConfigs[domain].supportedTypes.map((t) => (
          <option key={t} value={t}>
            {label(t)}
          </option>
        ))}
      </select>
    </label>
  );
  // Drafts live above the modal so switching retains entered text.
  // 草稿位于模态框上层，切换类型保留已输入内容。
  return (
    <Modal title={label("edit")} close={close}>
      {domain === "image-design" && (
        <div hidden={generic}>
          <PromptForm
            embedded
            prompt={promptDraft}
            close={close}
            save={save}
            typeControl={switcher}
            onDraft={setPromptDraft}
          />
        </div>
      )}
      {generic && (
        <form
          className="ip-editor"
          onSubmit={(e) => {
            e.preventDefault();
            try {
              save(
                validateResource(
                  {
                    ...draft,
                    type,
                    ...(type === "prompt"
                      ? { prompt: body }
                      : { content: body, references: JSON.parse(refs) }),
                    updatedAt: new Date().toISOString(),
                  },
                  domain,
                ),
              );
            } catch {
              setError(label("invalid"));
            }
          }}
        >
          {switcher}
          {(["title", "description", "sourceUrl", "fileName"] as const).map(
            (key) => (
              <label className="ip-field" key={key}>
                {label(key)}
                <input
                  required={key === "title"}
                  type={key === "sourceUrl" ? "url" : "text"}
                  value={draft[key] ?? ""}
                  onChange={(e) => updateDraft({ [key]: e.target.value })}
                />
              </label>
            ),
          )}
          <label className="ip-field">
            {label("category")}
            <select
              value={draft.task}
              onChange={(e) => {
                const c = categories.find((c) => c.id === e.target.value)!;
                updateDraft({ task: c.id, categoryId: c.children[0].id });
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
              required
              value={draft.categoryId}
              onChange={(e) => updateDraft({ categoryId: e.target.value })}
            >
              <option value="">{label("selectCategory")}</option>
              {categories
                .find((c) => c.id === draft.task)!
                .children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {localized(c)}
                  </option>
                ))}
            </select>
          </label>
          {(["tags"] as const).map((key) => (
            <label className="ip-field" key={key}>
              {label(key)}
              <input
                value={(draft[key] ?? []).join(", ")}
                onChange={(e) =>
                  updateDraft({
                    [key]: e.target.value
                      .split(",")
                      .map((v) => v.trim())
                      .filter(Boolean),
                  })
                }
              />
            </label>
          ))}
          {type === "skill" && (
            <>
              {(["skillName", "version"] as const).map((key) => (
                <label className="ip-field" key={key}>
                  {label(key)}
                  <input
                    value={skill[key] ?? ""}
                    onChange={(e) =>
                      setSkill({ ...skill, [key]: e.target.value })
                    }
                  />
                </label>
              ))}
              {(["platforms", "dependencies"] as const).map((key) => (
                <label className="ip-field" key={key}>
                  {label(key)}
                  <input
                    value={(skill[key] ?? []).join(", ")}
                    onChange={(e) =>
                      setSkill({
                        ...skill,
                        [key]: e.target.value
                          .split(",")
                          .map((v) => v.trim())
                          .filter(Boolean),
                      })
                    }
                  />
                </label>
              ))}
            </>
          )}
          {type === "skill" && (
            <button
              type="button"
              onClick={() => {
                if (!skill.content || window.confirm(label("replaceContent")))
                  setSkill({
                    ...skill,
                    content:
                      domain === "development"
                        ? "---\nname: code-review\ndescription: Review source code for correctness and maintainability.\n---\n\n# Code Review\n\n## Workflow\n1. Inspect the implementation.\n2. Identify actionable issues.\n3. Report prioritized findings.\n\n## Constraints\n- Preserve existing behavior.\n- Follow project conventions.\n"
                        : skillTemplate,
                  });
              }}
            >
              {label("template")}
            </button>
          )}
          <label className="ip-field">
            {label("content")}
            <textarea
              required
              rows={18}
              placeholder={
                type === "design"
                  ? "Paste or import the DESIGN.md content here..."
                  : undefined
              }
              value={body}
              onChange={(e) =>
                updateDraft(
                  type === "prompt"
                    ? { prompt: e.target.value }
                    : { content: e.target.value },
                )
              }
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
                  updateDraft({
                    ...imported,
                    ...(type === "prompt" ? { prompt: imported.content } : {}),
                  });
                  setError("");
                } catch (error) {
                  setError(
                    error instanceof Error ? error.message : label("invalid"),
                  );
                }
              }}
            />
          </label>
          {type === "skill" && (
            <label className="ip-field">
              {label("references")} (JSON)
              <textarea
                rows={4}
                value={refs}
                onChange={(e) => setRefs(e.target.value)}
              />
            </label>
          )}
          {error && <p role="alert">{error}</p>}
          <div className="ip-row">
            <button type="button" onClick={close}>
              {label("cancel")}
            </button>
            <button type="submit">{label("save")}</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

/** Converting drafts shares metadata, never duplicates the other resource body.
 * 切换类型只共享元数据，不复制另一类型的正文。 */
function sharedMetadata(p: PromptSkillResource) {
  return {
    domain: p.domain,
    fileName: p.fileName,
    id: p.id,
    title: p.title,
    titleZh: p.titleZh,
    description: p.description,
    descriptionZh: p.descriptionZh,
    task: p.task,
    categoryId: p.categoryId,
    tags: p.tags,
    useCases: p.useCases,
    styles: p.styles,
    inputTypes: p.inputTypes,
    outputTypes: p.outputTypes,
    sourceUrl: p.sourceUrl,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    media: p.media,
    language: p.language,
  };
}
