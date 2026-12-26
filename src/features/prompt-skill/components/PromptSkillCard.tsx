import { Check, Copy } from "lucide-react";
import type { PromptSkillResource } from "../types";
import { categoriesFor } from "../config";
import { usePromptSkillTranslation } from "../i18n";
import { PromptCardCover } from "./PromptCardCover";
import "./prompt-card.css";

/** A native stretched button opens details; Copy is its sibling, never a nested button.
 * 原生铺满按钮负责详情；复制按钮与其同级，不嵌套交互元素。
 * Only descriptions enter the summary. Full prompt and metadata remain in details/search.
 * 摘要仅使用用途说明，完整正文及元数据保留在详情与搜索中。 */
function resolveTypographicSubtitle(p: PromptSkillResource, zh: boolean) {
  if (zh && p.titleZh) {
    const trimmedZh = p.titleZh.trim();
    const trimmedTitle = p.title.trim();
    if (trimmedZh && trimmedZh !== trimmedTitle) {
      const separatorMatch = trimmedZh.match(/^(.+?)\s*·\s*(.+)$/);
      if (
        separatorMatch &&
        separatorMatch[1].trim().toLowerCase() === trimmedTitle.toLowerCase()
      ) {
        return separatorMatch[2].trim();
      }
      return trimmedZh;
    }
  }
  if (p.type === "skill" && p.skillName?.trim()) {
    return p.skillName.trim();
  }
  return "";
}

export function PromptSkillCard({
  prompt: p,
  open,
  copy,
  copied = false,
}: {
  prompt: PromptSkillResource;
  open: () => void;
  copy: () => void;
  copied?: boolean;
}) {
  const { zh, label, localized } = usePromptSkillTranslation();
  const category = categoriesFor(p.domain, p.type).find((c) => c.id === p.task);
  const typographicCard = p.domain === "development";
  const mainTitle = typographicCard
    ? p.title
    : zh
      ? p.titleZh || p.title
      : p.title;
  const subtitle = typographicCard ? resolveTypographicSubtitle(p, zh) : "";
  const isMonoSubtitle =
    typographicCard &&
    Boolean(subtitle) &&
    p.type === "skill" &&
    subtitle === p.skillName?.trim();
  const accessibleTitle = subtitle ? `${mainTitle} — ${subtitle}` : mainTitle;
  const description = (
    zh ? p.descriptionZh || p.description : p.description
  )?.trim();
  const categoryLabel = category
    ? localized(
        p.domain === "development"
          ? (category.children.find((c) => c.id === p.categoryId) ?? category)
          : category,
      )
    : label("category");
  const copyActionLabel = label(
    copied ? "copied" : p.type === "skill" ? "copySkill" : "copyPrompt",
  );
  if (typographicCard) {
    return (
      <article className="ip-card ip-card-typographic">
        <button
          type="button"
          className="ip-card-main"
          onClick={open}
          aria-haspopup="dialog"
          aria-label={`${label("viewDetails")}: ${accessibleTitle}`}
        />
        <div className="ip-card-body">
          <div className="ip-card-header">
            <h2 className="ip-card-title">{mainTitle}</h2>
            {subtitle && (
              <p
                className={`ip-card-subtitle${isMonoSubtitle ? " ip-card-subtitle-mono" : ""}`}
              >
                {subtitle}
              </p>
            )}
          </div>
          <div className="ip-card-details">
            <p className="ip-preview">{description}</p>
            <p className="ip-card-category">
              {label(p.type)} · {categoryLabel}
            </p>
          </div>
        </div>
        <div className="ip-card-footer">
          <button
            type="button"
            className="ip-card-copy ip-card-cta"
            aria-label={label(p.type === "skill" ? "copySkill" : "copyPrompt")}
            title={copyActionLabel}
            data-copied={copied}
            onClick={(event) => {
              event.stopPropagation();
              copy();
            }}
          >
            {copied ? (
              <Check size={15} strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Copy size={15} strokeWidth={1.7} aria-hidden="true" />
            )}
            <span>{copyActionLabel}</span>
          </button>
        </div>
      </article>
    );
  }
  return (
    <article className="ip-card">
      <button
        type="button"
        className="ip-card-main"
        onClick={open}
        aria-haspopup="dialog"
        aria-label={`${label("viewDetails")}: ${accessibleTitle}`}
      />
      <PromptCardCover
        task={p.task}
        categoryId={p.categoryId}
        media={p.media}
      />
      <div className="ip-card-content">
        <div className="ip-card-heading">
          <h2>{mainTitle}</h2>
          <button
            type="button"
            className="ip-card-copy"
            aria-label={label(p.type === "skill" ? "copySkill" : "copyPrompt")}
            title={copyActionLabel}
            data-copied={copied}
            onClick={(event) => {
              event.stopPropagation();
              copy();
            }}
          >
            {copied ? (
              <Check size={17} strokeWidth={1.6} aria-hidden="true" />
            ) : (
              <Copy size={17} strokeWidth={1.6} aria-hidden="true" />
            )}
          </button>
        </div>
        <p className="ip-preview">{description}</p>
        <p className="ip-card-category">
          {label(p.type)} · {categoryLabel}
        </p>
      </div>
    </article>
  );
}
