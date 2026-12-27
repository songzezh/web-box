/**
 * @file Site header coordinates navigation, shared theme and global language controls.
 *
 * 全站页头协调导航、共享主题及全局语言控制。
 */
import LanguageSwitcher from "./LanguageSwitcher";
import "../i18n/index";
import { useTranslation } from "react-i18next";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Box, HelpCircle, Menu, Monitor, Moon, Sun, X } from "lucide-react";
import { useTheme } from "../hooks/useTheme";
import GlobalNavigation from "./GlobalNavigation";

/**
 * Compose navigation, language and theme controls; local state coordinates mobile-menu
 * visibility and focus restoration.
 *
 * 全站 Header：组合导航、语言和主题切换，并用本地 State 管理移动菜单与焦点恢复。
 */
export default function Header() {
  const { t } = useTranslation([
    "common",
    "navigation",
    "categories",
    "resources",
    "tools",
  ]);
  const { preference, toggleTheme } = useTheme();
  const themeLabels = {
    light: t("common:themeLight"),
    dark: t("common:themeDark"),
    system: t("common:themeSystem"),
  };
  const nextPreference =
    preference === "light"
      ? "dark"
      : preference === "dark"
        ? "system"
        : "light";
  const themeAction = t("common:switchTheme", {
    current: themeLabels[preference],
    next: themeLabels[nextPreference],
  });
  const ThemeIcon = { light: Sun, dark: Moon, system: Monitor }[preference];
  const [open, setOpen] = useState(false);
  const [closeNonce, setCloseNonce] = useState(0);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  /*
   * Close mobile navigation after an internal selection and return focus to its trigger.
   * 站内入口选择后关闭移动导航并将焦点返回触发按钮。
   */
  function closeMenu() {
    setOpen(false);
    toggle.current?.focus();
  }

  /*
   * Dismiss any open desktop dropdown or mobile drawer when navigating via brand/utility links.
   * 通过品牌区或工具入口跳转时，统一收起已展开的桌面端下拉菜单或移动端抽屉。
   */
  function dismissAllMenus() {
    setOpen(false);
    setCloseNonce((n) => n + 1);
  }

  /*
   * Listen for Escape, outside pointers and desktop resizing only while open; remove all
   * listeners on close/unmount.
   *
   * 仅在菜单打开时监听 Escape、外部点击和桌面断点；关闭或卸载时移除监听，避免残留处理器。
   */
  useEffect(() => {
    if (!open) return;
    const firstFocusable =
      header.current?.querySelector<HTMLElement>(
        "#mobile-navigation [aria-current]",
      ) ??
      header.current?.querySelector<HTMLElement>(
        "#mobile-navigation a, #mobile-navigation button",
      );
    firstFocusable?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        toggle.current?.focus();
      }
    };
    const onResize = () => {
      if (window.innerWidth >= 1056) {
        const focusInMenu = header.current
          ?.querySelector("#mobile-navigation")
          ?.contains(document.activeElement);
        setOpen(false);
        if (focusInMenu || document.activeElement === toggle.current) {
          const desktopTarget =
            header.current?.querySelector<HTMLElement>(
              ".desktop-nav [aria-current]",
            ) ?? header.current?.querySelector<HTMLAnchorElement>(".brand");
          desktopTarget?.focus();
        }
      }
    };
    const onPointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !header.current?.contains(event.target)
      ) {
        setOpen(false);
        if (
          header.current
            ?.querySelector("#mobile-navigation")
            ?.contains(document.activeElement)
        )
          toggle.current?.focus();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  return (
    <header className="header" ref={header}>
      <div className="header-inner">
        <Link
          className="brand"
          to="/"
          aria-label={t("navigation:brandHome")}
          onClick={dismissAllMenus}
        >
          <Box size={24} strokeWidth={1.5} aria-hidden="true" />
          <span>
            Web <strong>Box</strong>
          </span>
        </Link>
        <GlobalNavigation
          className="desktop-nav"
          variant="desktop"
          closeNonce={closeNonce}
        />
        <LanguageSwitcher />
        <button
          type="button"
          className="theme-toggle"
          aria-label={themeAction}
          title={themeAction}
          onClick={toggleTheme}
        >
          <ThemeIcon size={20} strokeWidth={1.5} aria-hidden="true" />
        </button>
        <Link
          to="/help"
          className="header-help-link"
          aria-label={t("navigation:help")}
          title={t("navigation:help")}
          onClick={dismissAllMenus}
        >
          <HelpCircle size={20} strokeWidth={1.5} aria-hidden="true" />
        </Link>
        <button
          ref={toggle}
          type="button"
          className="menu-toggle"
          aria-label={
            open ? t("common:closeNavigation") : t("common:openNavigation")
          }
          aria-expanded={open}
          aria-controls="mobile-navigation"
          onClick={() => setOpen(!open)}
        >
          {open ? <X aria-hidden="true" /> : <Menu aria-hidden="true" />}
        </button>
      </div>
      {open && (
        <GlobalNavigation
          id="mobile-navigation"
          className="mobile-nav"
          variant="mobile"
          onNavigate={closeMenu}
          onBlur={(event) => {
            if (
              event.relatedTarget !== toggle.current &&
              !event.currentTarget.contains(event.relatedTarget)
            )
              setOpen(false);
          }}
        />
      )}
    </header>
  );
}
