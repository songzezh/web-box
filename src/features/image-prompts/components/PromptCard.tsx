import type { ImagePrompt } from "../types";
import { categories } from "../data/categories";
import { inputTypes } from "../data/inputTypes";
import { outputTypes } from "../data/outputTypes";
import { usePromptTranslation } from "../i18n";
import { PromptMedia } from "./PromptMedia";
export function PromptCard({
  prompt: p,
  open,
  copy,
  edit,
  duplicate,
  remove,
}: {
  prompt: ImagePrompt;
  open: () => void;
  copy: () => void;
  edit: () => void;
  duplicate: () => void;
  remove: () => void;
}) {
  const { zh, label, localized } = usePromptTranslation();
  const category = categories.find((c) => c.id === p.task)!;
  return (
    <article className="ip-card">
      <button className="ip-card-main" onClick={open} aria-haspopup="dialog">
        <PromptMedia media={p.media} />
        <div className="ip-card-content">
          <span className="ip-category">{localized(category)}</span>
          <h2>{zh ? p.titleZh || p.title : p.title}</h2>
          <p className="ip-preview">{p.prompt}</p>
          <p className="ip-flow">
            {p.inputTypes
              .map((x) => localized(inputTypes.find((v) => v.id === x)!))
              .join(" / ")}{" "}
            →{" "}
            {p.outputTypes
              .map((x) => localized(outputTypes.find((v) => v.id === x)!))
              .join(" / ")}
          </p>
          <div className="ip-tags">
            {p.tags.map((tag) => (
              <span key={tag}>
                {categories.find((c) => c.id === tag)
                  ? localized(categories.find((c) => c.id === tag)!)
                  : tag}
              </span>
            ))}
          </div>
        </div>
      </button>
      <div className="ip-actions">
        <button onClick={copy}>{label("copy")}</button>
        <details>
          <summary aria-label={label("more")}>···</summary>
          <div className="ip-menu">
            <button onClick={edit}>{label("edit")}</button>
            <button onClick={duplicate}>{label("duplicate")}</button>
            <button onClick={remove}>{label("delete")}</button>
          </div>
        </details>
      </div>
    </article>
  );
}
