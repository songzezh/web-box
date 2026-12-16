/**
 * @file Shared structured renderer for ToolGuide data.
 * Consumed by both ToolHelpModal (in-tool "?" dialog) and HelpCenterPage (/help).
 *
 * 工具使用指南通用内容渲染组件：由工具内 "?" 帮助弹窗与全局帮助中心页共同复用。
 */
import { useTranslation } from "react-i18next";
import {
  BookOpen,
  HelpCircle,
  Keyboard,
  Layers,
  ShieldAlert,
} from "lucide-react";
import type { ToolGuide } from "../../data/toolGuides/types";

export interface ToolGuideContentProps {
  guide: ToolGuide;
  /** Compact density for the in-tool modal vs full spacing for the Help Center page. */
  variant?: "modal" | "page";
}

export function ToolGuideContent({
  guide,
  variant = "page",
}: ToolGuideContentProps) {
  const { t } = useTranslation("common");

  return (
    <div className={`tg-content tg-content--${variant}`}>
      <p className="tg-summary">{guide.summary}</p>

      <section className="tg-section" aria-label={t("help.quickStart")}>
        <h3 className="tg-section-title">
          <BookOpen size={15} aria-hidden="true" />
          <span>{t("help.quickStart")}</span>
        </h3>
        <ol className="tg-steps">
          {guide.quickStart.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
      </section>

      <section className="tg-section" aria-label={t("help.features")}>
        <h3 className="tg-section-title">
          <Layers size={15} aria-hidden="true" />
          <span>{t("help.features")}</span>
        </h3>
        <div className="tg-feature-grid">
          {guide.features.map((feature, index) => (
            <div key={index} className="tg-feature-card">
              <h4 className="tg-feature-title">{feature.title}</h4>
              <p className="tg-feature-desc">{feature.description}</p>
            </div>
          ))}
        </div>
      </section>

      {guide.shortcuts && guide.shortcuts.length > 0 && (
        <section className="tg-section" aria-label={t("help.shortcuts")}>
          <h3 className="tg-section-title">
            <Keyboard size={15} aria-hidden="true" />
            <span>{t("help.shortcuts")}</span>
          </h3>
          <div className="tg-table-wrap">
            <table className="tg-shortcuts-table">
              <thead>
                <tr>
                  <th scope="col">{t("help.shortcutKey")}</th>
                  <th scope="col">{t("help.shortcutAction")}</th>
                </tr>
              </thead>
              <tbody>
                {guide.shortcuts.map((shortcut, index) => (
                  <tr key={index}>
                    <td>
                      <kbd className="tg-kbd">{shortcut.keys}</kbd>
                    </td>
                    <td>{shortcut.action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {guide.tipsOrLimits && guide.tipsOrLimits.length > 0 && (
        <section className="tg-section" aria-label={t("help.tipsOrLimits")}>
          <h3 className="tg-section-title">
            <ShieldAlert size={15} aria-hidden="true" />
            <span>{t("help.tipsOrLimits")}</span>
          </h3>
          <ul className="tg-tips-list">
            {guide.tipsOrLimits.map((tip, index) => (
              <li key={index}>{tip}</li>
            ))}
          </ul>
        </section>
      )}

      {guide.faq && guide.faq.length > 0 && (
        <section className="tg-section" aria-label={t("help.faq")}>
          <h3 className="tg-section-title">
            <HelpCircle size={15} aria-hidden="true" />
            <span>{t("help.faq")}</span>
          </h3>
          <dl className="tg-faq-list">
            {guide.faq.map((item, index) => (
              <div key={index} className="tg-faq-item">
                <dt className="tg-faq-q">{item.q}</dt>
                <dd className="tg-faq-a">{item.a}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
    </div>
  );
}
