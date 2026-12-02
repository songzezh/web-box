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
/**
 * Render title/children in a native dialog; close requests parent unmount. On mount,
 * capture trigger/overflow and lock scrolling; cleanup closes, restores overflow and
 * focuses a connected trigger.
 *
 * 在原生对话框渲染标题与子内容；close 请求父级卸载。挂载时记录触发元素及 overflow 并锁定滚动；清理时关闭、恢复 overflow 并聚焦仍连接的触发元素。
 */
export function Modal({
  title,
  children,
  close,
  className = "",
  footer,
}: {
  title: React.ReactNode;
  className?: string;
  footer?: React.ReactNode;
  children: React.ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const { t } = useResourceTranslation();
  /*
   * Capture the original trigger and body overflow once per mounted dialog; cleanup runs
   * when the parent unmounts it.
   * 每次对话框挂载仅捕获一次原触发元素和 body overflow；父级卸载时执行清理。
   */
  useEffect(() => {
    const trigger = document.activeElement as HTMLElement;
    const dialog = ref.current!;
    const overflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = overflow;
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className={`rl-modal modal-window ${className}`}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header className="modal-window-header">
        <ModalWindowControls />
        <h2 id={id}>{title}</h2>
        <button type="button" onClick={close} aria-label={t("lib.close")}>
          <X size={18} />
        </button>
      </header>
      <div className="modal-window-body">{children}</div>
      {footer}
    </dialog>
  );
}
