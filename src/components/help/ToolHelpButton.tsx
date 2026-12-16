/**
 * @file Unified "?" quick-help toolbar trigger for all implemented tools.
 * Automatically resolves structured guide data by toolId and opens ToolHelpModal.
 *
 * 工具栏统一 "?" 快捷帮助按钮：按 toolId 自动读取结构化指南并打开固定尺寸帮助弹窗。
 */
import { useRef, useState } from "react";
import { HelpCircle } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getToolGuideById } from "../../data/toolGuides";
import { ToolHelpModal } from "./ToolHelpModal";

export interface ToolHelpButtonProps {
  /** Canonical ToolDefinition.id (e.g., "json-formatter", "api-client", "color-palette"). */
  toolId: string;
  /** Optional accessible button label override. */
  ariaLabel?: string;
}

export function ToolHelpButton({ toolId, ariaLabel }: ToolHelpButtonProps) {
  const { t, i18n } = useTranslation("common");
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const guide = getToolGuideById(toolId, i18n.resolvedLanguage);
  if (!guide) return null;

  const label = ariaLabel ?? `${guide.name} — ${t("help.buttonLabel")}`;

  return (
    <div className="page-help-wrap">
      <button
        ref={triggerRef}
        type="button"
        className="page-help-trigger"
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={label}
        onClick={() => setOpen(true)}
      >
        <HelpCircle size={16} aria-hidden="true" />
      </button>
      {open && (
        <ToolHelpModal
          guide={guide}
          triggerRef={triggerRef}
          onClose={() => setOpen(false)}
        />
      )}
    </div>
  );
}
