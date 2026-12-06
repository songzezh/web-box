/**
 * @file Compact card view for a Design.md record with one-click copy and detail trigger.
 *
 * Design.md 文档卡片视图：支持一键复制正文与打开详情预览，复用统一卡片样式规范。
 */
import { Check, Copy } from "lucide-react";
import { PromptCardCover } from "../../prompt-skill/components/PromptCardCover";
import "../../prompt-skill/components/prompt-card.css";
import { getDesignMdCategory, getDesignMdModeConfig } from "../config";
import { useDesignMdTranslation } from "../i18n";
import type { DesignMdRecord } from "../types";

export function DesignMdCard({
  record,
  open,
  copy,
  copied = false,
}: {
  record: DesignMdRecord;
  open: () => void;
  copy: () => void;
  copied?: boolean;
}) {
  const { zh, label, localized } = useDesignMdTranslation();
  const category = getDesignMdCategory(record.categoryId);
  const modeConfig = getDesignMdModeConfig(record.mode);
  const title = zh ? record.titleZh || record.title : record.title;
  const description = (
    zh ? record.descriptionZh || record.description : record.description
  )?.trim();

  return (
    <article className="ip-card">
      <button
        type="button"
        className="ip-card-main"
        onClick={open}
        aria-haspopup="dialog"
        aria-label={`${label("viewDetails")}: ${title}`}
      />
      <PromptCardCover task="design-md" categoryId={record.categoryId} />
      <div className="ip-card-content">
        <div className="ip-card-heading">
          <h2>{title}</h2>
          <button
            type="button"
            className="ip-card-copy"
            aria-label={label("copyContent")}
            title={label(copied ? "copied" : "copyContent")}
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
          {label(modeConfig.labelKey)} · {localized(category)}
        </p>
      </div>
    </article>
  );
}
