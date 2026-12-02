import { useState } from "react";
import { Modal } from "../../resource/components/Modal";
import { PromptForm } from "./PromptForm";
import type { PromptResource, PromptSkillResource, SkillResource, ResourceType } from "../types";
import { validateResource } from "../domain";
import { usePromptSkillTranslation } from "../i18n";
import { categories } from "../data/categories";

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
export default function ResourceForm({prompt, close, save}: {prompt: PromptSkillResource; close: () => void; save: (p: PromptSkillResource) => void}) {
  const {label, localized} = usePromptSkillTranslation();
  const [type, setType] = useState<ResourceType>(prompt.type);
  const [promptDraft, setPromptDraft] = useState<PromptResource>(() => prompt.type === "prompt" ? prompt : {...sharedMetadata(prompt), type: "prompt", prompt: ""});
  const [skill, setSkill] = useState<SkillResource>(() => prompt.type === "skill" ? prompt : {...sharedMetadata(prompt), type: "skill", content: ""});
  const [refs, setRefs] = useState(JSON.stringify(skill.references ?? [], null, 2));
  const [error, setError] = useState("");
  const switcher = <label className="ip-field">{label("resourceType")}<select value={type} onChange={e => setType(e.target.value as ResourceType)}><option value="prompt">{label("prompt")}</option><option value="skill">{label("skill")}</option></select></label>;
  // Drafts live above the modal so switching retains entered text.
  // 草稿位于模态框上层，切换类型保留已输入内容。
  return <Modal title={label("edit")} close={close}>
    <div hidden={type !== "prompt"}><PromptForm embedded prompt={promptDraft} close={close} save={save} typeControl={switcher} onDraft={setPromptDraft} /></div>
    {type === "skill" && <form className="ip-editor" onSubmit={e => {
      e.preventDefault();
      try { save(validateResource({...skill, references: JSON.parse(refs), updatedAt: new Date().toISOString()})); } catch { setError(label("invalid")); }
    }}>
      {switcher}
      {(["title", "description", "skillName", "version", "sourceUrl"] as const).map(key => <label className="ip-field" key={key}>{label(key)}<input required={key === "title"} type={key === "sourceUrl" ? "url" : "text"} value={skill[key] ?? ""} onChange={e => setSkill({...skill, [key]: e.target.value})} /></label>)}
      <label className="ip-field">{label("category")}<select value={skill.task} onChange={e => {const c = categories.find(c => c.id === e.target.value)!;setSkill({...skill, task: c.id, categoryId: c.children[0].id});}}>{categories.map(c => <option key={c.id} value={c.id}>{localized(c)}</option>)}</select></label>
      <label className="ip-field">{label("category")}<select value={skill.categoryId} onChange={e => setSkill({...skill, categoryId: e.target.value})}>{categories.find(c => c.id === skill.task)!.children.map(c => <option key={c.id} value={c.id}>{localized(c)}</option>)}</select></label>
      {(["tags", "platforms", "dependencies"] as const).map(key => <label className="ip-field" key={key}>{label(key)}<input value={(skill[key] ?? []).join(", ")} onChange={e => setSkill({...skill, [key]: e.target.value.split(",").map(v => v.trim()).filter(Boolean)})} /></label>)}
      <button type="button" onClick={() => {if (!skill.content || window.confirm(label("replaceContent"))) setSkill({...skill, content: skillTemplate});}}>{label("template")}</button>
      <label className="ip-field">{label("content")}<textarea required rows={18} value={skill.content} onChange={e => setSkill({...skill, content: e.target.value})} /></label>
      <label className="ip-field">{label("references")} (JSON)<textarea rows={4} value={refs} onChange={e => setRefs(e.target.value)} /></label>
      {error && <p role="alert">{error}</p>}
      <div className="ip-row"><button type="button" onClick={close}>{label("cancel")}</button><button type="submit">{label("save")}</button></div>
    </form>}
  </Modal>;
}

/** Converting drafts shares metadata, never duplicates the other resource body.
 * 切换类型只共享元数据，不复制另一类型的正文。 */
function sharedMetadata(p: PromptSkillResource) {
  return {id: p.id, title: p.title, titleZh: p.titleZh, description: p.description,
    descriptionZh: p.descriptionZh, task: p.task, categoryId: p.categoryId,
    tags: p.tags, useCases: p.useCases, styles: p.styles, inputTypes: p.inputTypes,
    outputTypes: p.outputTypes, sourceUrl: p.sourceUrl, createdAt: p.createdAt, updatedAt: p.updatedAt,
    media: p.media, language: p.language};
}
