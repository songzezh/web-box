import { lazy, Suspense, useState } from "react";
import { Modal } from "../../resource/components/Modal";
import { download } from "../../resource/exporter";
import { PromptDetail } from "./PromptDetail";
import type { PromptSkillResource } from "../types";
import { usePromptSkillTranslation } from "../i18n";
import { categories } from "../data/categories";
import { isValidSourceUrl } from "../utils/sourceUrl";
const SkillMarkdown = lazy(() => import("./SkillMarkdown"));

/** One modal boundary dispatches inert resource details. / 统一详情边界按类型展示静态内容。 */
export default function ResourceDetailModal(props: {
  prompt: PromptSkillResource; close: () => void; copy: (text: string) => void;
  edit: () => void; duplicate: () => void; remove: () => void; canManage: boolean;
}) {
  const { label, zh, localized } = usePromptSkillTranslation();
  const [raw, setRaw] = useState(false);
  const p = props.prompt;
  if (p.type === "prompt") return <PromptDetail {...props} prompt={p} />;
  const section = (key: string, text?: string) => text ? <section className="ip-section"><h3>{label(key)}</h3><p className="ip-preserve">{text}</p></section> : null;
  const category = categories.find(c => c.id === p.task);
  return <Modal title={zh ? p.titleZh || p.title : p.title} close={props.close}>
    <div className="ip-detail">
      <div className="ip-detail-actions">
        <button disabled={!props.canManage} onClick={props.edit}>{label("edit")}</button>
        <button disabled={!props.canManage} onClick={props.duplicate}>{label("duplicate")}</button>
        <button disabled={!props.canManage} onClick={props.remove}>{label("delete")}</button>
      </div>
      {section("description", zh ? p.descriptionZh || p.description : p.description)}
      {section("skillName", p.skillName)}
      {section("category", category ? localized(category) : p.categoryId)}
      {section("tags", p.tags.join(", "))}
      <section className="ip-section">
        <h3>{label("content")}</h3>
        <div className="ip-row">
          <button aria-pressed={!raw} onClick={() => setRaw(false)}>{label("preview")}</button>
          <button aria-pressed={raw} onClick={() => setRaw(true)}>{label("raw")}</button>
          <button onClick={() => props.copy(p.content)}>{label("copySkill")}</button>
          <button onClick={() => download(p.content, "SKILL.md", "text/markdown;charset=utf-8")}>{label("downloadSkill")}</button>
        </div>
        {raw ? <pre>{p.content}</pre> : <Suspense fallback={<p>{label("loading")}</p>}><SkillMarkdown content={p.content} /></Suspense>}
      </section>
      {section("platforms", p.platforms?.join(", "))}
      {section("dependencies", p.dependencies?.join(", "))}
      {section("version", p.version)}
      {!!p.references?.length && <section><h3>{label("references")}</h3><ul>{p.references.filter(r => isValidSourceUrl(r.url)).map((r, i) => <li key={i}><a href={r.url} target="_blank" rel="noopener noreferrer">{r.name || r.url}</a></li>)}</ul></section>}
      {isValidSourceUrl(p.sourceUrl) && <section className="ip-source"><h3>{label("source")}</h3><a href={p.sourceUrl!.trim()} target="_blank" rel="noopener noreferrer">{p.sourceUrl}</a></section>}
    </div>
  </Modal>;
}
