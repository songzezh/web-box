/**
 * @file Compact "?" help popover trigger for Content-First toolbars.
 * Keeps usage guides, tool descriptions and keyboard shortcuts accessible on demand
 * without consuming default above-the-fold viewport height.
 *
 * 紧凑型 "?" 帮助浮层按钮：将工具说明、特性简介与快捷键提示按需收纳在工具栏右侧，
 * 不占用默认首屏视口空间。
 */
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { HelpCircle } from "lucide-react";
import { useTranslation } from "react-i18next";

export interface PageHelpButtonProps {
  /** Short heading shown inside the popover (optional). */
  title?: string;
  /** Primary description text shown inside the popover (optional). */
  description?: string;
  /** Accessible button label override; defaults to common:pageHelp. */
  ariaLabel?: string;
  /** Keep popover mounted with HTML `hidden` attribute when closed. */
  keepMounted?: boolean;
  /** Additional details (shortcuts, privacy note, hints). */
  children?: ReactNode;
}

export function PageHelpButton({
  title,
  description,
  ariaLabel,
  keepMounted = false,
  children,
}: PageHelpButtonProps) {
  const { t } = useTranslation("common");
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const popoverId = useId();
  const label = ariaLabel ?? t("pageHelp");

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !wrapRef.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open]);

  if (!title && !description && !children) return null;

  return (
    <div className="page-help-wrap" ref={wrapRef}>
      <button
        ref={triggerRef}
        type="button"
        className="page-help-trigger"
        aria-label={label}
        aria-expanded={open}
        aria-controls={popoverId}
        title={label}
        onClick={() => setOpen((prev) => !prev)}
      >
        <HelpCircle size={16} aria-hidden="true" />
      </button>
      {(open || keepMounted) && (
        <div
          id={popoverId}
          className="page-help-popover"
          role="region"
          aria-label={label}
          hidden={!open}
        >
          {title && <p className="page-help-title">{title}</p>}
          {description && <p className="page-help-desc">{description}</p>}
          {children}
        </div>
      )}
    </div>
  );
}
