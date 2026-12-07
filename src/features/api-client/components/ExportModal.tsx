/**
 * @file Fixed-dimension Export & Share Modal supporting:
 * 1) Single-request Debug Report (Markdown / JSON) with default-ON sensitive masking
 * 2) cURL Command with variable substitution and sensitive masking toggle
 * 3) Postman Collection v2.1 JSON export
 * 4) Postman Environment JSON export
 *
 * 固定尺寸导出弹窗：支持脱敏调试报告（Markdown/JSON）、cURL 命令、Postman Collection v2.1 与 Environment 导出。
 */
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, ShieldCheck, X } from "lucide-react";
import { ModalWindowControls } from "../../../components/ui/ModalWindowControls";
import "../../../components/ui/modal.css";
import type {
  ApiCollection,
  ApiEnvironment,
  ApiRequest,
  ApiResponseData,
  ExportModalTab,
} from "../types";
import { useApiClientTranslation } from "../i18n";
import {
  buildJsonReport,
  buildMarkdownReport,
} from "../exporters/reportExporter";
import { serializeRequestToCurl } from "../parsers/curlParser";
import { serializePostmanCollection } from "../parsers/postmanCollection";
import { serializePostmanEnvironment } from "../parsers/postmanEnvironment";
import {
  copyToClipboard,
  downloadTextFile,
  formatTimestampForFile,
  sanitizeFilename,
} from "../utils/formatters";
import type { VariableScope } from "../utils/variables";

export interface ExportModalProps {
  initialTab?: ExportModalTab;
  request: ApiRequest;
  response: ApiResponseData | null;
  collections: ApiCollection[];
  activeCollectionId: string | null;
  environments: ApiEnvironment[];
  activeEnvId: string | null;
  scope: VariableScope;
  onExported?: (kind: ExportModalTab, filename: string) => void;
  onCopied?: (ok: boolean) => void;
  onClose: () => void;
}

export default function ExportModal({
  initialTab = "report",
  request,
  response,
  collections,
  activeCollectionId,
  environments,
  activeEnvId,
  scope,
  onExported,
  onCopied,
  onClose,
}: ExportModalProps) {
  const { t } = useApiClientTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  const [tab, setTab] = useState<ExportModalTab>(initialTab);
  const [maskSecrets, setMaskSecrets] = useState(true);
  const [reportFormat, setReportFormat] = useState<"md" | "json">("md");
  const [selectedColId, setSelectedColId] = useState<string>(
    activeCollectionId ?? collections[0]?.id ?? "",
  );
  const [selectedEnvId, setSelectedEnvId] = useState<string>(
    activeEnvId ?? environments[0]?.id ?? "",
  );
  const [copiedSnapshot, setCopiedSnapshot] = useState<string | null>(null);

  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const prevOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = prevOverflow;
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);

  // Reset modal body scrollTop on tab change
  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [tab, reportFormat, selectedColId, selectedEnvId]);

  const activeEnvName =
    environments.find((e) => e.id === activeEnvId)?.name ?? null;
  const selectedCollection =
    collections.find((c) => c.id === selectedColId) ?? collections[0] ?? null;
  const selectedEnvironment =
    environments.find((e) => e.id === selectedEnvId) ?? environments[0] ?? null;

  const previewContent = useMemo(() => {
    if (tab === "report") {
      const opts = {
        request,
        response,
        scope,
        environmentName: activeEnvName,
        maskSecrets,
      };
      return reportFormat === "md"
        ? buildMarkdownReport(opts)
        : buildJsonReport(opts);
    }
    if (tab === "curl") {
      return serializeRequestToCurl(request, scope, { maskSecrets });
    }
    if (tab === "collection") {
      return selectedCollection
        ? serializePostmanCollection(selectedCollection)
        : "";
    }
    return selectedEnvironment
      ? serializePostmanEnvironment(selectedEnvironment)
      : "";
  }, [
    tab,
    request,
    response,
    scope,
    activeEnvName,
    maskSecrets,
    reportFormat,
    selectedCollection,
    selectedEnvironment,
  ]);

  const copiedJustNow =
    copiedSnapshot !== null && copiedSnapshot === previewContent;

  const handleCopy = async () => {
    if (!previewContent) return;
    const ok = await copyToClipboard(previewContent);
    if (ok) {
      setCopiedSnapshot(previewContent);
      window.setTimeout(() => setCopiedSnapshot(null), 1800);
    }
    onCopied?.(ok);
  };

  const handleDownload = () => {
    if (!previewContent) return;
    const stamp = formatTimestampForFile();
    let filename = "";
    let mime = "text/plain;charset=utf-8";

    if (tab === "report") {
      const base = sanitizeFilename(request.name, "api-report");
      filename = `${base}_report_${stamp}.${reportFormat}`;
      mime =
        reportFormat === "json"
          ? "application/json;charset=utf-8"
          : "text/markdown;charset=utf-8";
    } else if (tab === "curl") {
      const base = sanitizeFilename(request.name, "request");
      filename = `${base}_${stamp}.sh`;
      mime = "text/x-shellscript;charset=utf-8";
    } else if (tab === "collection" && selectedCollection) {
      filename = `${sanitizeFilename(selectedCollection.name, "collection")}.postman_collection.json`;
      mime = "application/json;charset=utf-8";
    } else if (tab === "environment" && selectedEnvironment) {
      filename = `${sanitizeFilename(selectedEnvironment.name, "environment")}.postman_environment.json`;
      mime = "application/json;charset=utf-8";
    }

    if (!filename) return;
    downloadTextFile(previewContent, filename, mime);
    onExported?.(tab, filename);
  };

  const hasContent = previewContent.length > 0;

  return (
    <dialog
      ref={dialogRef}
      className="modal-window modal-window-fixed modal-window-lg ac-modal"
      aria-labelledby={titleId}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (outside) onClose();
      }}
    >
      <header className="modal-window-header">
        <ModalWindowControls />
        <h2 id={titleId}>{t("exportModalTitle")}</h2>
        <button type="button" onClick={onClose} aria-label={t("envClose")}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="modal-window-subheader ac-modal-subbar">
        <div className="ac-tabs-group" role="tablist">
          {(
            [
              ["report", t("exportTabReport")],
              ["curl", t("exportTabCurl")],
              ["collection", t("exportTabCollection")],
              ["environment", t("exportTabEnvironment")],
            ] as const
          ).map(([tabKey, label]) => (
            <button
              key={tabKey}
              type="button"
              role="tab"
              aria-selected={tab === tabKey}
              className={`ac-tab${tab === tabKey ? " is-active" : ""}`}
              onClick={() => setTab(tabKey)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div ref={bodyRef} className="modal-window-body ac-export-body">
        {(tab === "report" || tab === "curl") && (
          <div className="ac-export-options">
            <label className="ac-checkbox-label">
              <input
                type="checkbox"
                checked={maskSecrets}
                onChange={(e) => setMaskSecrets(e.target.checked)}
              />
              <ShieldCheck size={14} aria-hidden="true" />
              <span>{t("exportMaskSecrets")}</span>
            </label>

            {tab === "report" && (
              <div className="ac-seg-group">
                <button
                  type="button"
                  className={`ac-seg-btn${reportFormat === "md" ? " is-active" : ""}`}
                  onClick={() => setReportFormat("md")}
                >
                  {t("exportFormatMd")}
                </button>
                <button
                  type="button"
                  className={`ac-seg-btn${reportFormat === "json" ? " is-active" : ""}`}
                  onClick={() => setReportFormat("json")}
                >
                  {t("exportFormatJson")}
                </button>
              </div>
            )}
          </div>
        )}

        {tab === "collection" && (
          <div className="ac-export-options">
            {collections.length > 0 ? (
              <div className="ac-field-row">
                <label
                  htmlFor="ac-export-col-select"
                  className="ac-field-label"
                >
                  {t("exportSelectCollection")}
                </label>
                <select
                  id="ac-export-col-select"
                  className="ac-select"
                  value={selectedCollection?.id ?? ""}
                  onChange={(e) => setSelectedColId(e.target.value)}
                >
                  {collections.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="ac-muted-note">{t("exportNoCollections")}</p>
            )}
          </div>
        )}

        {tab === "environment" && (
          <div className="ac-export-options">
            {environments.length > 0 ? (
              <div className="ac-field-row">
                <label
                  htmlFor="ac-export-env-select"
                  className="ac-field-label"
                >
                  {t("exportSelectEnvironment")}
                </label>
                <select
                  id="ac-export-env-select"
                  className="ac-select"
                  value={selectedEnvironment?.id ?? ""}
                  onChange={(e) => setSelectedEnvId(e.target.value)}
                >
                  {environments.map((env) => (
                    <option key={env.id} value={env.id}>
                      {env.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="ac-muted-note">{t("exportNoEnvironments")}</p>
            )}
          </div>
        )}

        {hasContent && (
          <pre className="ac-export-preview">
            <code>{previewContent}</code>
          </pre>
        )}
      </div>

      <footer className="ac-modal-footer">
        <button
          type="button"
          className="ac-btn ac-btn--ghost"
          onClick={onClose}
        >
          {t("envClose")}
        </button>
        <button
          type="button"
          className="ac-btn ac-btn--ghost"
          disabled={!hasContent}
          onClick={handleCopy}
        >
          {copiedJustNow ? (
            <Check size={14} aria-hidden="true" />
          ) : (
            <Copy size={14} aria-hidden="true" />
          )}
          <span>{t("exportCopyBtn")}</span>
        </button>
        <button
          type="button"
          className="ac-btn ac-btn--primary"
          disabled={!hasContent}
          onClick={handleDownload}
        >
          <Download size={14} aria-hidden="true" />
          <span>{t("exportDownloadBtn")}</span>
        </button>
      </footer>
    </dialog>
  );
}
