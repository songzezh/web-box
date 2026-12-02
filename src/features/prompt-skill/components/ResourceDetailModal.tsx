import { lazy, Suspense, useState } from "react";
import { Modal } from "../../resource/components/Modal";
import { download } from "../../resource/exporter";
import { PromptDetail } from "./PromptDetail";
import type { PromptSkillResource } from "../types";
import { usePromptSkillTranslation } from "../i18n";
import { categoriesFor, typeConfig } from "../config";
import { isValidSourceUrl } from "../utils/sourceUrl";
const SkillMarkdown = lazy(() => import("./SkillMarkdown"));

/** One modal boundary dispatches inert resource details. / 统一详情边界按类型展示静态内容。 */
export default function ResourceDetailModal(props: {
  prompt: PromptSkillResource;
  close: () => void;
  copy: (text: string) => void;
  edit: () => void;
  duplicate: () => void;
  remove: () => void;
  canManage: boolean;
}) {
  const { label, zh, localized } = usePromptSkillTranslation();
  const [raw, setRaw] = useState(false);
  const p = props.prompt;
  if (p.type === "prompt" && p.domain !== "development")
    return <PromptDetail {...props} prompt={p} />;
  const section = (key: string, text?: string) =>
    text ? (
      <section className="ip-section">
        <h3>{label(key)}</h3>
        <p className="ip-preserve">{text}</p>
      </section>
    ) : null;
  const category = categoriesFor(p.domain, p.type).find((c) => c.id === p.task);
  return (
    <Modal title={zh ? p.titleZh || p.title : p.title} close={props.close}>
      <div className="ip-detail">
        <div className="ip-detail-actions">
          <button disabled={!props.canManage} onClick={props.edit}>
            {label("edit")}
          </button>
          <button disabled={!props.canManage} onClick={props.duplicate}>
            {label("duplicate")}
          </button>
          <button disabled={!props.canManage} onClick={props.remove}>
            {label("delete")}
          </button>
        </div>
        {section(
          "description",
          zh ? p.descriptionZh || p.description : p.description,
        )}
        {section("resourceType", typeConfig[p.type].label)}
        {section("fileName", p.fileName)}
        {section("skillName", p.type !== "prompt" ? p.skillName : undefined)}
        {section(
          "category",
          category
            ? localized(
                category.children.find((c) => c.id === p.categoryId) ??
                  category,
              )
            : p.categoryId,
        )}
        {section("tags", p.tags.join(", "))}
        <section className="ip-section">
          <h3>{label("content")}</h3>
          <div className="ip-row">
            <button aria-pressed={!raw} onClick={() => setRaw(false)}>
              {label("preview")}
            </button>
            <button aria-pressed={raw} onClick={() => setRaw(true)}>
              {label("raw")}
            </button>
            <button
              onClick={() =>
                props.copy(p.type === "prompt" ? p.prompt : p.content)
              }
            >
              {p.type === "skill" ? label("copySkill") : label("copy")}
            </button>
            <button
              onClick={() =>
                download(
                  p.type === "prompt" ? p.prompt : p.content,
                  p.fileName || typeConfig[p.type].defaultFileName,
                  "text/markdown;charset=utf-8",
                )
              }
            >
              {p.type === "skill"
                ? label("downloadSkill")
                : "Download " +
                  (p.fileName || typeConfig[p.type].defaultFileName)}
            </button>
          </div>
          {raw ? (
            <pre>{p.type === "prompt" ? p.prompt : p.content}</pre>
          ) : (
            <Suspense fallback={<p>{label("loading")}</p>}>
              <SkillMarkdown
                content={p.type === "prompt" ? p.prompt : p.content}
              />
            </Suspense>
          )}
        </section>
        {section(
          "platforms",
          (p.type !== "prompt" ? p.platforms : undefined)?.join(", "),
        )}
        {section(
          "dependencies",
          (p.type !== "prompt" ? p.dependencies : undefined)?.join(", "),
        )}
        {section("version", p.type !== "prompt" ? p.version : undefined)}
        {!!(p.type !== "prompt" ? p.references : undefined)?.length && (
          <section>
            <h3>{label("references")}</h3>
            <ul>
              {(p.type !== "prompt" ? (p.references ?? []) : [])
                .filter((r) => isValidSourceUrl(r.url))
                .map((r, i) => (
                  <li key={i}>
                    <a href={r.url} target="_blank" rel="noopener noreferrer">
                      {r.name || r.url}
                    </a>
                  </li>
                ))}
            </ul>
          </section>
        )}
        {isValidSourceUrl(p.sourceUrl) && (
          <section className="ip-source">
            <h3>{label("source")}</h3>
            <a
              href={p.sourceUrl!.trim()}
              target="_blank"
              rel="noopener noreferrer"
            >
              {p.sourceUrl}
            </a>
          </section>
        )}
      </div>
    </Modal>
  );
}
