/**
 * @file Placeholder page for the Color Palette tool under the Design category.
 *
 * 配色工具占位页面：遵循项目工具页布局、国际化、暗黑模式及返回分类入口规范。
 */
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import { getCategoryPath } from "../../registry";
import { ToolPageLayout } from "../../components/Tools";

export default function ColorPalettePage() {
  const copy = useCatalogTranslation();
  const { t } = useTranslation(["common", "categories", "tools"]);

  return (
    <ToolPageLayout
      title={copy.tool("color-palette", "name")}
      description={copy.tool("color-palette", "description")}
    >
      <div className="empty-state">
        <div>
          <span className="tag">{t("common:comingSoon")}</span>
          <h2>{t("common:plannedTitle")}</h2>
          <p>{t("common:plannedDescription")}</p>
          <Link to={getCategoryPath("design")}>
            {t("common:backCategory", { name: copy.category("design") })}
          </Link>
        </div>
      </div>
    </ToolPageLayout>
  );
}
