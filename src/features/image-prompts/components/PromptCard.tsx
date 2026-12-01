import type { ImagePrompt } from "../types";
import { categories } from "../data/categories";
import { inputTypes } from "../data/inputTypes";
import { outputTypes } from "../data/outputTypes";
import { usePromptTranslation } from "../i18n";
import { PromptCardCover } from "./PromptCardCover";
import "./prompt-card.css";
/** One existing card keeps all business callbacks; cover and content are presentation only.
 * 复用现有卡片及全部业务回调，封面和内容仅调整展示层。 */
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
  const category = categories.find((c) => c.id === p.task);
  const title = zh ? p.titleZh || p.title : p.title;
  // Descriptions carry purpose; raw prompt text remains the copy/detail source.
  // 说明表达用途；完整原始正文始终用于复制和详情。
  const description =
    (zh ? p.descriptionZh || p.description : p.description)?.trim() || p.prompt;
  const tags = p.tags.slice(0, 3);
  return (
    <article className="ip-card">
      <button
        type="button"
        className="ip-card-main"
        onClick={open}
        aria-haspopup="dialog"
        aria-label={`${label("viewDetails")}: ${title}`}
      >
        <PromptCardCover
          task={p.task}
          categoryId={p.categoryId}
          category={category ? localized(category) : label("all")}
          media={p.media}
        />
        <div className="ip-card-content">
          <h2>{title}</h2>
          <p className="ip-preview">{description}</p>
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
            {tags.map((tag) => (
              <span key={tag}>
                {categories.find((c) => c.id === tag)
                  ? localized(categories.find((c) => c.id === tag)!)
                  : tag}
              </span>
            ))}
            {p.tags.length > 3 && (
              <span
                aria-label={label("moreTags", { count: p.tags.length - 3 })}
              >
                +{p.tags.length - 3}
              </span>
            )}
          </div>
        </div>
      </button>
      <div className="ip-actions">
        <button type="button" onClick={copy}>
          {label("copyPrompt")}
        </button>
        <button
          type="button"
          className="ip-view-details"
          onClick={open}
          aria-haspopup="dialog"
        >
          {label("viewDetails")}
        </button>
        <details className="ip-card-more">
          <summary aria-label={label("more")}>···</summary>
          <div className="ip-menu">
            <button type="button" onClick={edit}>
              {label("edit")}
            </button>
            <button type="button" onClick={duplicate}>
              {label("duplicate")}
            </button>
            <button type="button" onClick={remove}>
              {label("delete")}
            </button>
          </div>
        </details>
      </div>
    </article>
  );
}
