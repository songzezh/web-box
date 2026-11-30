import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { SlidersHorizontal } from "lucide-react";
import { useResourceTranslation } from "../useResourceTranslation";

/** Presentation-only disclosure; URL filter state remains owned by ResourceLibrary.
 * 仅管理浮层展示；URL 筛选状态仍由 ResourceLibrary 统一管理。 */
export function ResourceFilterPopover({ count, children }: { count: number; children: ReactNode }) {
  const { t } = useResourceTranslation();
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const position = () => {
      const button = trigger.current;
      const popup = panel.current;
      if (!button || !popup) return;
      const rect = button.getBoundingClientRect();
      const width = Math.min(320, window.innerWidth - 16);
      const top = Math.max(8, Math.min(rect.bottom + 8, window.innerHeight - 240));
      popup.style.width = `${width}px`;
      popup.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`;
      popup.style.top = `${top}px`;
      popup.style.maxHeight = `${Math.max(0, window.innerHeight - top - 8)}px`;
    };
    // Fixed positioning keeps the popup out of document flow; clamping handles narrow viewports.
    // fixed 定位不占文档流；按视口约束坐标，适配窄屏及滚动，不推动资源列表。
    position();
    panel.current?.querySelector<HTMLElement>("select, input, button")?.focus();
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !panel.current?.contains(event.target) && !trigger.current?.contains(event.target)) setOpen(false);
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        trigger.current?.focus();
      } else if (event.key === "Tab") {
        // Nonmodal popup: leaving by Tab closes it without trapping or stealing focus.
        // 非模态浮层：Tab 离开时关闭，不捕获或抢回焦点。
        const items = [...(panel.current?.querySelectorAll<HTMLElement>("select, input, button:not(:disabled)") ?? [])];
        if ((event.shiftKey && document.activeElement === items[0]) || (!event.shiftKey && document.activeElement === items.at(-1))) {
          event.preventDefault();
          setOpen(false);
          trigger.current?.focus();
          if (!event.shiftKey) trigger.current?.parentElement?.nextElementSibling?.querySelector<HTMLElement>("select, button")?.focus();
        }
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", keyboard);
    window.addEventListener("resize", position);
    window.addEventListener("scroll", position, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", keyboard);
      window.removeEventListener("resize", position);
      window.removeEventListener("scroll", position, true);
    };
  }, [open]);
  const content = <div ref={panel} id={id} className="rl-filters" hidden={!open} role="dialog" aria-label={t("lib.filters")}>
    {children}
  </div>;
  return <div className="rl-filter-control">
    <button ref={trigger} type="button" className="rl-filter-trigger" aria-expanded={open}
      aria-controls={id} aria-haspopup="dialog" onClick={() => setOpen(!open)}>
      <SlidersHorizontal size={18} aria-hidden="true" />
      {t("lib.filters")}{count > 0 ? ` (${count})` : ""}
    </button>
    {/* Portal escapes content containment; closed markup stays SSR-safe and occupies no space.
        Portal 避免内容容器裁剪或改变定位；关闭时保留兼容 SSR 的隐藏结构，不占空间。 */}
    {open ? createPortal(content, document.body) : content}
  </div>;
}
