/**
 * @file Global language control delegates state and persistence to i18next.
 *
 * 全局语言控件将状态与持久化交给 i18next。
 */
import { Languages } from "lucide-react";
import { useTranslation } from "react-i18next";
import "../i18n";

/**
 * Toggle en/zh-CN directly; the i18n listener persists the choice and synchronizes HTML
 * lang.
 *
 * 在 en 与 zh-CN 间直接切换；持久化和文档 lang 同步由 i18n 入口监听器处理。
 */
export default function LanguageSwitcher() {
  const { t, i18n } = useTranslation();
  const currentLanguage = i18n.resolvedLanguage === "zh-CN" ? "zh-CN" : "en";
  const action = t("selectLanguage");

  /*
   * Delegate language state to i18next so every subscribed view and the central persistence
   * listener update together.
   * 将语言状态交给 i18next，使所有订阅视图与统一持久化监听器一同更新。
   */
  function toggleLanguage() {
    const nextLanguage = currentLanguage === "en" ? "zh-CN" : "en";
    void i18n.changeLanguage(nextLanguage);
  }

  return (
    <button
      type="button"
      className="theme-toggle language-switcher language-toggle"
      title={action}
      aria-label={action}
      onClick={toggleLanguage}
    >
      <Languages size={20} strokeWidth={1.5} aria-hidden="true" />
    </button>
  );
}
