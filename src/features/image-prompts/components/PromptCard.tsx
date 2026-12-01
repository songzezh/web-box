import { Check, Copy } from "lucide-react";
import type { ImagePrompt } from "../types";
import { categories } from "../data/categories";
import { usePromptTranslation } from "../i18n";
import { PromptCardCover } from "./PromptCardCover";
import "./prompt-card.css";

/** A native stretched button opens details; Copy is its sibling, never a nested button.
 * 原生铺满按钮负责详情；复制按钮与其同级，不嵌套交互元素。
 * Only descriptions enter the summary. Full prompt and metadata remain in details/search.
 * 摘要仅使用用途说明，完整正文及元数据保留在详情与搜索中。 */
export function PromptCard({ prompt: p, open, copy, copied = false }: {
  prompt: ImagePrompt;
  open: () => void;
  copy: () => void;
  copied?: boolean;
}) {
  const { zh, label, localized } = usePromptTranslation();
  const category = categories.find(c => c.id === p.task);
  const title = zh ? p.titleZh || p.title : p.title;
  const description = (zh ? p.descriptionZh || p.description : p.description)?.trim();
  return (
    <article className="ip-card">
      <button type="button" className="ip-card-main" onClick={open}
        aria-haspopup="dialog" aria-label={`${label("viewDetails")}: ${title}`} />
      <PromptCardCover task={p.task} categoryId={p.categoryId} media={p.media} />
      <div className="ip-card-content">
        <div className="ip-card-heading">
          <h2>{title}</h2>
          <button type="button" className="ip-card-copy" aria-label={label("copyPrompt")}
            title={label(copied ? "copied" : "copyPrompt")} data-copied={copied} onClick={event => { event.stopPropagation(); copy(); }}>
            {copied ? <Check size={17} strokeWidth={1.6} aria-hidden="true" /> : <Copy size={17} strokeWidth={1.6} aria-hidden="true" />}
          </button>
        </div>
        <p className="ip-preview">{description}</p>
        <p className="ip-card-category">{category ? localized(category) : label("category")}</p>
      </div>
    </article>
  );
}
