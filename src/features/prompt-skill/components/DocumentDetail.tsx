import { lazy, Suspense, useState, type ReactNode } from "react";
import { FileText, ExternalLink, Copy, Download } from "lucide-react";
import { Modal } from "../../resource/components/Modal";
import { download } from "../../resource/exporter";
import { categoriesFor, typeConfig } from "../config";
import { usePromptSkillTranslation } from "../i18n";
import { isValidSourceUrl } from "../utils/sourceUrl";
import type { PromptSkillResource } from "../types";
import "./document-detail.css";
const SkillMarkdown = lazy(() => import("./SkillMarkdown"));
export interface DetailProps {
  prompt: PromptSkillResource;
  close: () => void;
  copy: (text: string) => void;
  edit: () => void;
  duplicate: () => void;
  remove: () => void;
  canManage: boolean;
}
export function DocumentDetail({
  children,
  ...props
}: DetailProps & { children?: ReactNode }) {
  const { prompt: p } = props;
  const { zh, label, localized } = usePromptSkillTranslation();
  const [raw, setRaw] = useState(false);
  const content = p.type === "prompt" ? p.prompt : p.content;
  const category = categoriesFor(p.domain, p.type).find((c) => c.id === p.task);
  const description = zh ? p.descriptionZh || p.description : p.description;
  const source = isValidSourceUrl(p.sourceUrl)
    ? p.sourceUrl!.trim()
    : undefined;
  const sourceLabel = source
    ? new URL(source).host + new URL(source).pathname.replace(/\/$/, "")
    : "";
  const fileName =
    p.fileName ||
    (p.type === "prompt" ? "Prompt" : typeConfig[p.type].defaultFileName);
  const date = new Date(p.updatedAt);
  return (
    <Modal
      className="ip-document-modal"
      size="wide"
      fixedHeight
      scrollResetKey={raw}
      close={props.close}
      title={
        <span className="ip-document-window-title">
          <FileText size={16} aria-hidden="true" />
          {fileName}
        </span>
      }
      footer={
        <footer className="ip-document-footer">
          <span>
            {zh ? "更新于" : "Updated"}{" "}
            {Number.isNaN(date.getTime()) ? (
              "—"
            ) : (
              <time dateTime={p.updatedAt}>
                {date.toLocaleDateString(zh ? "zh-CN" : "en-GB", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </time>
            )}
          </span>
          <div>
            <button disabled={!props.canManage} onClick={props.edit}>
              {label("edit")}
            </button>
            <button disabled={!props.canManage} onClick={props.duplicate}>
              {label("duplicate")}
            </button>
            <button
              className="ip-document-delete"
              disabled={!props.canManage}
              onClick={props.remove}
            >
              {label("delete")}
            </button>
          </div>
        </footer>
      }
    >
      <div className="ip-detail ip-document">
        <section className="ip-document-overview">
          <h1>{zh ? p.titleZh || p.title : p.title}</h1>
          {description && (
            <p className="ip-document-description">{description}</p>
          )}
          <div className="ip-document-metadata">
            {category && (
              <span>
                {localized(
                  category.children.find((c) => c.id === p.categoryId) ??
                    category,
                )}
              </span>
            )}
            {p.tags.map((tag) => (
              <span className="ip-document-tag" key={tag}>
                {tag}
              </span>
            ))}
          </div>
          {source && (
            <section className="ip-source">
              <h3 className="sr-only">{label("source")}</h3>
              <a
                className="ip-source-link"
                href={source}
                title={source}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${label("openSource")}: ${source}`}
              >
                <ExternalLink size={14} aria-hidden="true" />
                <span>{sourceLabel}</span>
              </a>
            </section>
          )}
        </section>
        <section className="ip-section ip-document-content">
          <div className="ip-document-toolbar">
            <div
              className="ip-document-tabs"
              role="group"
              aria-label={zh ? "内容视图" : "Content view"}
            >
              <button aria-pressed={!raw} onClick={() => setRaw(false)}>
                {label("preview")}
              </button>
              <button aria-pressed={raw} onClick={() => setRaw(true)}>
                {label("raw")}
              </button>
            </div>
            <div className="ip-document-tools">
              <button onClick={() => props.copy(content)} title={label("copy")}>
                <Copy size={15} aria-hidden="true" />
                {p.type === "skill" ? label("copySkill") : label("copy")}
              </button>
              <button
                onClick={() =>
                  download(
                    content,
                    p.fileName || typeConfig[p.type].defaultFileName,
                    "text/markdown;charset=utf-8",
                  )
                }
                title={zh ? "下载" : "Download"}
              >
                <Download size={15} aria-hidden="true" />
                <span>
                  {p.type === "skill"
                    ? label("downloadSkill")
                    : "Download " +
                      (p.fileName || typeConfig[p.type].defaultFileName)}
                </span>
              </button>
            </div>
          </div>
          <div className="ip-document-viewer">
            {!content?.trim() ? (
              <p className="ip-document-description">
                {zh ? "暂无文档内容" : "No document content available."}
              </p>
            ) : raw ? (
              <pre className="ip-document-raw" tabIndex={0}>
                <code>{content}</code>
              </pre>
            ) : (
              <Suspense fallback={<p>{label("loading")}</p>}>
                <SkillMarkdown content={content} />
              </Suspense>
            )}
          </div>
        </section>
        {children && <div className="ip-document-extras">{children}</div>}
      </div>
    </Modal>
  );
}
