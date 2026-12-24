/**
 * @file Document reader modal for Design.md records with Markdown preview, raw source,
 * copy, UTF-8 download and management actions.
 *
 * Design.md 文档详情模态框：支持 Markdown 预览、源文切换、一键复制、下载与管理操作。
 */
import { lazy, Suspense, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Copy, Download, ExternalLink, FileCode, Layers, Type } from "lucide-react";
import { parseDesignMdToSpec } from "../../../utils/designTokens";
import { buildTypographyRouteStateFromDesignMd } from "../../../utils/typography/designMdBridge";
import type { FrontendSpecsRouteState } from "../../../types/designTokens";
import { Modal } from "../../resource/components/Modal";
import { download } from "../../resource/exporter";
import { isValidSourceUrl } from "../../prompt-skill/utils/sourceUrl";
import "../../prompt-skill/components/document-detail.css";
import {
  DEFAULT_DESIGN_MD_FILE_NAME,
  getDesignMdCategory,
  getDesignMdModeConfig,
} from "../config";
import { useDesignMdTranslation } from "../i18n";
import type { DesignMdRecord } from "../types";

const SkillMarkdown = lazy(
  () => import("../../prompt-skill/components/SkillMarkdown"),
);

export default function DesignMdDetailModal({
  record,
  close,
  copy,
  edit,
  duplicate,
  remove,
  canManage,
}: {
  record: DesignMdRecord;
  close: () => void;
  copy: (text: string) => void;
  edit: () => void;
  duplicate: () => void;
  remove: () => void;
  canManage: boolean;
}) {
  const { zh, label, localized } = useDesignMdTranslation();
  const navigate = useNavigate();
  const [raw, setRaw] = useState(false);
  const category = getDesignMdCategory(record.categoryId);
  const modeConfig = getDesignMdModeConfig(record.mode);
  const description = zh
    ? record.descriptionZh || record.description
    : record.description;
  const notes = zh ? record.notesZh || record.notes : record.notes;
  const source = isValidSourceUrl(record.sourceUrl)
    ? record.sourceUrl!.trim()
    : undefined;
  const sourceLabel = source
    ? new URL(source).host + new URL(source).pathname.replace(/\/$/, "")
    : "";
  const fileName =
    record.fileName ||
    modeConfig.defaultFileName ||
    DEFAULT_DESIGN_MD_FILE_NAME;
  const date = new Date(record.updatedAt);

  return (
    <Modal
      className="ip-document-modal"
      size="wide"
      fixedHeight
      scrollResetKey={raw}
      close={close}
      title={
        <span className="ip-document-window-title">
          <FileCode size={16} aria-hidden="true" />
          {fileName}
        </span>
      }
      footer={
        <footer className="ip-document-footer">
          <span>
            {label("updatedAt")}{" "}
            {Number.isNaN(date.getTime()) ? (
              "—"
            ) : (
              <time dateTime={record.updatedAt}>
                {date.toLocaleDateString(zh ? "zh-CN" : "en-GB", {
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                })}
              </time>
            )}
          </span>
          <div>
            <button type="button" disabled={!canManage} onClick={edit}>
              {label("edit")}
            </button>
            <button type="button" disabled={!canManage} onClick={duplicate}>
              {label("duplicate")}
            </button>
            <button
              type="button"
              className="ip-document-delete"
              disabled={!canManage}
              onClick={remove}
            >
              {label("delete")}
            </button>
          </div>
        </footer>
      }
    >
      <div className="ip-detail ip-document">
        <section className="ip-document-overview">
          <h1>{zh ? record.titleZh || record.title : record.title}</h1>
          {description && (
            <p className="ip-document-description">{description}</p>
          )}
          <div className="ip-document-metadata">
            <span>{label(modeConfig.labelKey)}</span>
            <span>{localized(category)}</span>
            {record.tags.map((tag) => (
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
              aria-label={label("contentView")}
            >
              <button
                type="button"
                aria-pressed={!raw}
                onClick={() => setRaw(false)}
              >
                {label("preview")}
              </button>
              <button
                type="button"
                aria-pressed={raw}
                onClick={() => setRaw(true)}
              >
                {label("raw")}
              </button>
            </div>
            <div className="ip-document-tools">
              <button
                type="button"
                onClick={() => {
                  const sourceTitle = zh
                    ? record.titleZh || record.title
                    : record.title;
                  const state: FrontendSpecsRouteState = {
                    designSpec: parseDesignMdToSpec(
                      record.content,
                      sourceTitle,
                    ),
                    sourceTitle,
                  };
                  close();
                  navigate("/dev/frontend-specs", { state });
                }}
                title={label("verifyInSpecs")}
              >
                <Layers size={15} aria-hidden="true" />
                <span>{label("verifyInSpecs")}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const sourceTitle = zh
                    ? record.titleZh || record.title
                    : record.title;
                  const isPreset =
                    record.tags.includes("preset") ||
                    record.tags.includes("readonly");
                  const state = buildTypographyRouteStateFromDesignMd({
                    specId: record.id,
                    specName: sourceTitle,
                    content: record.content,
                    isPreset,
                  });
                  close();
                  navigate("/design/typography", { state });
                }}
                title={label("tuneInTypography")}
              >
                <Type size={15} aria-hidden="true" />
                <span>{label("tuneInTypography")}</span>
              </button>
              <button
                type="button"
                onClick={() => copy(record.content)}
                title={label("copy")}
              >
                <Copy size={15} aria-hidden="true" />
                {label("copy")}
              </button>
              <button
                type="button"
                onClick={() =>
                  download(
                    record.content,
                    fileName,
                    "text/markdown;charset=utf-8",
                  )
                }
                title={label("download")}
              >
                <Download size={15} aria-hidden="true" />
                <span>
                  {label("download")} {fileName}
                </span>
              </button>
            </div>
          </div>
          <div className="ip-document-viewer">
            {raw ? (
              <pre className="ip-document-raw" tabIndex={0}>
                <code>{record.content}</code>
              </pre>
            ) : (
              <Suspense fallback={<p>{label("loading")}</p>}>
                <SkillMarkdown content={record.content} />
              </Suspense>
            )}
          </div>
        </section>

        {notes && (
          <div className="ip-document-extras">
            <dl className="ip-document-properties">
              <div>
                <dt>{label("notes")}</dt>
                <dd>{notes}</dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </Modal>
  );
}
