/**
 * @file Fixed-dimension Import Modal supporting drag-and-drop files, file picker,
 * and direct paste for Postman Collection v2.1, Postman Environment, and cURL commands.
 *
 * 固定尺寸导入弹窗：支持拖拽文件、本地文件选择与文本直接粘贴，自动识别集合/环境/cURL。
 */
import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type DragEvent,
} from "react";
import { CheckCircle2, FileJson2, Terminal, Upload, X } from "lucide-react";
import { ModalWindowControls } from "../../../components/ui/ModalWindowControls";
import "../../../components/ui/modal.css";
import { useApiClientTranslation } from "../i18n";
import { detectImportFormat } from "../parsers/requestImporter";

export interface ImportModalProps {
  onImportText: (rawText: string) => boolean;
  onImportFiles: (files: FileList) => void;
  onClose: () => void;
}

export default function ImportModal({
  onImportText,
  onImportFiles,
  onClose,
}: ImportModalProps) {
  const { t } = useApiClientTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleId = useId();

  const [rawText, setRawText] = useState("");
  const [dragActive, setDragActive] = useState(false);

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

  const detected = useMemo(() => detectImportFormat(rawText), [rawText]);
  const detectedKind = detected.kind;

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!dragActive) setDragActive(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
    setDragActive(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onImportFiles(e.dataTransfer.files);
      onClose();
    }
  };

  const handleSubmit = () => {
    if (!rawText.trim()) return;
    const ok = onImportText(rawText);
    if (ok) {
      onClose();
    }
  };

  const statusText =
    detectedKind === "postman-collection"
      ? t("importDetectedCollection")
      : detectedKind === "postman-environment"
        ? t("importDetectedEnvironment")
        : detectedKind === "powershell"
          ? t("importDetectedPowershell", {
              cmdlet: detected.detail ?? "Invoke-WebRequest",
            })
          : detectedKind === "curl-cmd"
            ? t("importDetectedCurlCmd")
            : detectedKind === "curl-powershell"
              ? t("importDetectedCurlPowershell")
              : detectedKind === "curl-bash"
                ? t("importDetectedCurlBash")
                : t("importDetectedUnknown");

  const isTerminalKind =
    detectedKind === "curl-bash" ||
    detectedKind === "curl-cmd" ||
    detectedKind === "curl-powershell" ||
    detectedKind === "powershell";

  return (
    <dialog
      ref={dialogRef}
      className="modal-window modal-window-fixed ac-modal"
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
        <h2 id={titleId}>{t("importModalTitle")}</h2>
        <button type="button" onClick={onClose} aria-label={t("importCancel")}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div className="modal-window-body ac-import-body">
        <div
          className={`ac-dropzone${dragActive ? " is-active" : ""}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          onClick={() => fileInputRef.current?.click()}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              fileInputRef.current?.click();
            }
          }}
        >
          <Upload size={22} aria-hidden="true" />
          <p className="ac-dropzone-title">{t("importDropTitle")}</p>
          <p className="ac-dropzone-sub">{t("importDropSubtitle")}</p>
          <input
            ref={fileInputRef}
            type="file"
            className="sr-only"
            multiple
            accept=".json,.ps1,.sh,.cmd,.bat,.txt,.curl"
            onChange={(e) => {
              if (e.target.files && e.target.files.length > 0) {
                onImportFiles(e.target.files);
                onClose();
              }
            }}
          />
        </div>

        <div className="ac-import-paste-block">
          <div className="ac-import-paste-head">
            <label htmlFor="ac-import-textarea" className="ac-field-label">
              {t("importPasteLabel")}
            </label>
            <span
              className={`ac-detect-badge${detectedKind !== "unknown" ? " is-detected" : ""}`}
            >
              {isTerminalKind ? (
                <Terminal size={12} aria-hidden="true" />
              ) : detectedKind !== "unknown" ? (
                <CheckCircle2 size={12} aria-hidden="true" />
              ) : (
                <FileJson2 size={12} aria-hidden="true" />
              )}
              <span>{statusText}</span>
            </span>
          </div>
          <textarea
            id="ac-import-textarea"
            className="ac-code-textarea ac-import-textarea"
            value={rawText}
            onChange={(e) => setRawText(e.target.value)}
            placeholder={t("importPastePlaceholder")}
            spellCheck={false}
          />
        </div>
      </div>

      <footer className="ac-modal-footer">
        <button
          type="button"
          className="ac-btn ac-btn--ghost"
          onClick={onClose}
        >
          {t("importCancel")}
        </button>
        <button
          type="button"
          className="ac-btn ac-btn--primary"
          disabled={!rawText.trim()}
          onClick={handleSubmit}
        >
          <Upload size={14} aria-hidden="true" />
          <span>{t("importSubmit")}</span>
        </button>
      </footer>
    </dialog>
  );
}
