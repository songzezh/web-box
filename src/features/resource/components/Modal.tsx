import { useEffect, useId, useRef } from "react";
import { X } from "lucide-react";
import { useResourceTranslation } from "../useResourceTranslation";
export function Modal({
  title,
  children,
  close,
}: {
  title: string;
  children: React.ReactNode;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  const { t } = useResourceTranslation();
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
      className="rl-modal"
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
    >
      <header>
        <h2 id={id}>{title}</h2>
        <button type="button" onClick={close} aria-label={t("lib.close")}>
          <X size={18} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
