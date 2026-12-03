/** Shared Resource navigation primitives. No routing, data, or persistence dependencies.
 * 通用导航 UI；不依赖业务路由、数据或持久化。 Legacy rl-* classes retain Resource styling. */
import {
  useEffect,
  useId,
  useRef,
  type ComponentProps,
  type ReactNode,
} from "react";
import { ChevronRight, File, Folder, FolderOpen, X } from "lucide-react";
import "./sidebar.css";

export function SidebarContainer(props: ComponentProps<"aside">) {
  return <aside {...props} className={`rl-sidebar ${props.className ?? ""}`} />;
}
export function SidebarNavigation(props: ComponentProps<"nav">) {
  return (
    <nav {...props} className={`rl-navigation ${props.className ?? ""}`} />
  );
}
export function SidebarHeader({ children }: { children: ReactNode }) {
  return <header className="rl-sidebar-header">{children}</header>;
}
export function SidebarScrollArea(props: ComponentProps<"div">) {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <div
      {...props}
      className={`rl-sidebar-scroll ${props.className ?? ""}`}
      tabIndex={0}
      onScroll={(event) => {
        const viewport = event.currentTarget;
        viewport.dataset.scrolling = "true";
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          viewport.dataset.scrolling = "false";
        }, 700);
        props.onScroll?.(event);
      }}
    />
  );
}

/** Expansion is independent from selection. Collapsed descendants stay mounted and inert. */
export function SidebarTreeNode({
  label,
  expanded,
  onToggle,
  navigation,
  children,
}: {
  label: string;
  expanded?: boolean;
  onToggle?: () => void;
  navigation: ReactNode;
  children?: ReactNode;
}) {
  const childrenId = useId();
  const Icon = children ? (expanded ? FolderOpen : Folder) : File;
  return (
    <li className="rl-resource-tree-item">
      <div className="rl-resource-tree-row">
        {children ? (
          <button
            type="button"
            aria-label={label}
            aria-expanded={expanded}
            aria-controls={childrenId}
            onClick={(event) => {
              const panel = document.getElementById(childrenId);
              if (expanded && panel?.contains(document.activeElement))
                event.currentTarget.focus();
              onToggle?.();
            }}
          >
            <Icon size={16} aria-hidden="true" />
          </button>
        ) : (
          <span className="rl-resource-tree-leaf">
            <Icon size={16} aria-hidden="true" />
          </span>
        )}
        {navigation}
      </div>
      {children && (
        <div
          id={childrenId}
          className="rl-resource-tree-expansion"
          data-expanded={expanded}
          aria-hidden={!expanded}
          inert={!expanded}
        >
          <div className="rl-resource-tree-clip">
            <ul className="rl-resource-tree-children">{children}</ul>
          </div>
        </div>
      )}
    </li>
  );
}

export function SidebarCollapsibleSection({
  label,
  expanded,
  onToggle,
  count = 0,
  children,
}: {
  label: string;
  expanded: boolean;
  onToggle: () => void;
  count?: number;
  children: ReactNode;
}) {
  const contentId = useId();
  return (
    <section className="rl-sidebar-tags">
      <h3>
        <button
          type="button"
          className="rl-tags-trigger"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={onToggle}
        >
          <ChevronRight size={14} aria-hidden="true" />
          <span>{label}</span>
          {count > 0 && <small>{count}</small>}
        </button>
      </h3>
      <div
        id={contentId}
        className="rl-tags-expansion"
        data-expanded={expanded}
        inert={!expanded}
        aria-hidden={!expanded}
      >
        <div className="rl-tags-clip">{children}</div>
      </div>
    </section>
  );
}
export function SidebarTagOption({
  label,
  checked,
  onChange,
  count,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
  count?: number;
}) {
  return (
    <label className="rl-tag-option">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
      />
      <span>{label}</span>
      {count !== undefined && <small>{count}</small>}
    </label>
  );
}

export function SidebarDrawerFrame(props: ComponentProps<"dialog">) {
  return <dialog {...props} className={`rl-drawer ${props.className ?? ""}`} />;
}

/** Same native, left-edge drawer as Resource; controlled clients get focus restoration. */
export function SidebarDrawer({
  title,
  closeLabel,
  close,
  children,
}: {
  title: string;
  closeLabel: string;
  close: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const trigger = document.activeElement as HTMLElement;
    const element = dialog.current!;
    element.showModal();
    return () => {
      element.close();
      if (trigger?.isConnected) trigger.focus();
    };
  }, []);
  return (
    <SidebarDrawerFrame
      ref={dialog}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <button type="button" aria-label={closeLabel} onClick={close}>
        <X size={20} aria-hidden="true" />
      </button>
      {children}
    </SidebarDrawerFrame>
  );
}
