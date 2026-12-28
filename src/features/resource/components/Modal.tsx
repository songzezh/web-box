/**
 * @file Shared native dialog shell for resource workflows; the parent unmounts it in
 * response to close. Browser dialog semantics provide modal focus containment.
 *
 * 资源操作共用的原生对话框外壳；父级收到 close 后卸载组件。浏览器对话框语义提供模态焦点约束。
 */
import { useEffect, useId, useRef } from "react";
import { ModalWindowControls } from "../../../components/ui/ModalWindowControls";
import { X } from "lucide-react";
import { useResourceTranslation } from "../useResourceTranslation";
export type ModalSize = "default" | "lg" | "wide";

/**
 * Render title/children in a native dialog; close requests parent unmount. On mount,
 * capture trigger/overflow and lock scrolling; cleanup closes, restores overflow and
 * focuses a connected trigger.
 * Supports fixed viewport dimensions (`fixedHeight`), non-scrolling `subHeader` slot
 * (for Tab bars/toolbars), and automatic body scroll reset (`scrollResetKey`) to
 * eliminate layout shift across multi-view / multi-tab workflows.
 *
 * 在原生对话框渲染标题与子内容；close 请求父级卸载。挂载时记录触发元素及 overflow 并锁定滚动；
 * 清理时关闭、恢复 overflow 并聚焦仍连接的触发元素。支持固定视口尺寸（fixedHeight）、
 * 固定子头部插槽（subHeader）与视图切换自动重置滚动条（scrollResetKey），消除多 Tab 弹窗抖动。
 */
export function Modal({
  title,
  children,
  close,
  className = "",
  size = "default",
  fixedHeight = false,
  subHeader,
  footer,
  scrollResetKey,
}: {
  title: React.ReactNode;
  className?: string;
  size?: ModalSize;
  fixedHeight?: boolean;
  subHeader?: React.ReactNode;
  footer?: React.ReactNode;
  scrollResetKey?: string | number | boolean;
  children: React.ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const { t } = useResourceTranslation();
  /*
   * Capture the original trigger and body overflow once per mounted dialog; cleanup runs
   * when the parent unmounts it.
   * 每次对话框挂载仅捕获一次原触发元素和 body overflow；父级卸载时执行清理。
   */
  useEffect(() => {
    const trigger = document.activeElement as HTMLElement | null;
    const dialog = ref.current;
    if (!dialog) return;
    const overflow = document.body.style.overflow;
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    document.body.style.overflow = "hidden";
    return () => {
      if (typeof dialog.close === "function" && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
      document.body.style.overflow = overflow;
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);
  useEffect(() => {
    if (scrollResetKey !== undefined && bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [scrollResetKey]);
  const classes = [
    "rl-modal",
    "modal-window",
    fixedHeight ? "modal-window-fixed" : "",
    size !== "default" ? `modal-window-${size}` : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");
  return (
    <dialog
      ref={ref}
      className={classes}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const bounds = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < bounds.left ||
          e.clientX > bounds.right ||
          e.clientY < bounds.top ||
          e.clientY > bounds.bottom
        ) {
          close();
        }
      }}
    >
      <header className="modal-window-header">
        <ModalWindowControls />
        <h2 id={id}>{title}</h2>
        <button type="button" onClick={close} aria-label={t("lib.close")}>
          <X size={18} />
        </button>
      </header>
      {subHeader && <div className="modal-window-subheader">{subHeader}</div>}
      <div ref={bodyRef} className="modal-window-body">
        {children}
      </div>
      {footer}
    </dialog>
  );
}
