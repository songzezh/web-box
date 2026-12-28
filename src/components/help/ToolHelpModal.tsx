/**
 * @file Fixed-dimension in-tool "?" Help Modal driven by src/data/toolGuides/.
 * Strictly obeys DESIGN.md Fixed Dimensions + Flex Internal Scroll + scrollbar-gutter: stable.
 *
 * 工具内统一 "?" 帮助弹窗：消费 src/data/toolGuides/ 单一数据源，
 * 严格遵循固定外框尺寸 + Flex 内部滚动 + scrollbar-gutter: stable 零抖动规范。
 */
import { useEffect, useId, useRef } from "react";
import { Link, useInRouterContext } from "react-router-dom";
import { ArrowUpRight, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ToolGuide } from "../../data/toolGuides/types";
import { ModalWindowControls } from "../ui/ModalWindowControls";
import { ToolGuideContent } from "./ToolGuideContent";
import "../ui/modal.css";
import "./help.css";

export interface ToolHelpModalProps {
  guide: ToolGuide;
  triggerRef?: React.RefObject<HTMLButtonElement | null>;
  onClose: () => void;
}

export function ToolHelpModal({
  guide,
  triggerRef,
  onClose,
}: ToolHelpModalProps) {
  const { t } = useTranslation("common");
  const inRouter = useInRouterContext();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const modal = dialogRef.current;
    if (!modal) return;
    const triggerEl = triggerRef?.current ?? null;
    const previousOverflow = document.body.style.overflow;
    if (typeof modal.showModal === "function") {
      if (!modal.open) modal.showModal();
    } else {
      modal.setAttribute("open", "");
    }
    document.body.style.overflow = "hidden";
    if (bodyRef.current) bodyRef.current.scrollTop = 0;

    return () => {
      if (typeof modal.close === "function" && modal.open) {
        modal.close();
      } else {
        modal.removeAttribute("open");
      }
      document.body.style.overflow = previousOverflow;
      if (triggerEl?.isConnected) {
        triggerEl.focus({ preventScroll: true });
      }
    };
  }, [triggerRef]);

  return (
    <dialog
      ref={dialogRef}
      className="modal-window modal-window-fixed tool-help-modal"
      aria-modal="true"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        if (
          event.clientX < bounds.left ||
          event.clientX > bounds.right ||
          event.clientY < bounds.top ||
          event.clientY > bounds.bottom
        ) {
          onClose();
        }
      }}
    >
      <header className="modal-window-header">
        <ModalWindowControls />
        <h2 id={titleId}>{guide.name}</h2>
        <button
          type="button"
          aria-label={t("help.close")}
          title={t("help.close")}
          onClick={onClose}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </header>

      <div ref={bodyRef} className="modal-window-body tool-help-modal-body">
        <ToolGuideContent guide={guide} variant="modal" />
      </div>

      <footer className="tool-help-modal-footer">
        {inRouter ? (
          <Link
            to={`/help/${encodeURIComponent(guide.toolId)}`}
            className="tool-help-center-link"
            onClick={onClose}
          >
            <span>{t("help.viewAllInHelpCenter")}</span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </Link>
        ) : (
          <a
            href={`#/help/${encodeURIComponent(guide.toolId)}`}
            className="tool-help-center-link"
            onClick={onClose}
          >
            <span>{t("help.viewAllInHelpCenter")}</span>
            <ArrowUpRight size={15} aria-hidden="true" />
          </a>
        )}
        <button type="button" className="tool-help-close-btn" onClick={onClose}>
          {t("help.close")}
        </button>
      </footer>
    </dialog>
  );
}
