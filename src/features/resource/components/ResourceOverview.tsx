import { useMemo, type ReactNode } from "react";
import { ArrowRight, Folder, Search, Tags } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import type { Library, LocalizedText } from "../types";
import { resourceTypeLabel } from "../presentation";
import { resourceOverview } from "../overview";
import { useResourceTranslation } from "../useResourceTranslation";
import { PageHelpButton } from "../../../components/PageHelpButton";

/** A Content-First entry into the existing library. Search submits to the list route.
 * 内容优先的统一资源库入口；移除大号标题与常驻介绍，搜索提交后进入既有列表。
 */
export function ResourceOverview({
  db,
  leadingActions,
}: {
  db: Library;
  leadingActions?: ReactNode;
}) {
  const { t, i18n } = useResourceTranslation();
  const navigate = useNavigate();
  const data = useMemo(() => resourceOverview(db), [db]);
  const zh = i18n.resolvedLanguage === "zh-CN";
  const name = (text: LocalizedText) =>
    (zh ? text.zh || text.en : text.en) || t("overview.untitled");
  const names = new Intl.ListFormat(zh ? "zh-CN" : "en", {
    style: "short",
    type: "conjunction",
  });
  const number = new Intl.NumberFormat(zh ? "zh-CN" : "en");
  return (
    <div className="rl-overview">
      <h1 className="sr-only">{t("lib.title")}</h1>
      <div className="rl-overview-toolbar">
        {leadingActions}
        <form
          className="rl-overview-search"
          role="search"
          onSubmit={(event) => {
            event.preventDefault();
            const query = String(
              new FormData(event.currentTarget).get("q") ?? "",
            ).trim();
            const params = new URLSearchParams();
            if (query.trim()) params.set("q", query.trim());
            navigate({ pathname: "/resource/all", search: params.toString() });
          }}
        >
          <label className="rl-search">
            <Search size={16} aria-hidden="true" />
            <input
              name="q"
              type="search"
              aria-label={t("lib.search")}
              placeholder={t("lib.search")}
            />
          </label>
          <button className="rl-primary" type="submit">
            {t("overview.searchAction")}
          </button>
          <Link to="/resource/all" className="rl-overview-all">
            {t("lib.all")}
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </form>
        <PageHelpButton
          title={t("lib.title")}
          description={t("overview.description")}
          keepMounted
        />
      </div>
      <dl
        className="rl-overview-statistics"
        aria-label={t("overview.glance")}
      >
        {Object.entries(data.statistics).map(([key, count]) => (
          <div key={key}>
            <dt>{t(`overview.stat.${key}`)}</dt>
            <dd>{number.format(count)}</dd>
          </div>
        ))}
      </dl>

      <section
        className="rl-overview-section"
        aria-labelledby="resource-organization"
      >
        <h2 id="resource-organization">{t("overview.organized")}</h2>
        <p>{t("overview.organizationIntro")}</p>
        <div className="rl-overview-organization">
          <ul className="rl-overview-tree" aria-label={t("overview.hierarchy")}>
            <li>
              <span>{t("lib.title")}</span>
              <ul>
                <li>
                  <span>{t("overview.space")}</span>
                  <ul>
                    <li>
                      <span>{t("overview.category")}</span>
                      <ul>
                        <li>
                          <span>{t("overview.subcategory")}</span>
                          <ul>
                            <li>
                              <span>{t("overview.resource")}</span>
                            </li>
                          </ul>
                        </li>
                        <li>
                          <span>{t("overview.resource")}</span>
                        </li>
                      </ul>
                    </li>
                  </ul>
                </li>
              </ul>
            </li>
          </ul>
          <dl className="rl-overview-definitions">
            {(
              [
                "category",
                "subcategory",
                "resourceType",
                "tags",
              ] as const
            ).map((key) => (
              <div key={key}>
                <dt>{t(`overview.${key}`)}</dt>
                <dd>{t(`overview.${key}Description`)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p className="rl-overview-note">
          <Tags size={16} aria-hidden="true" />
          {t("overview.tagNote")}
        </p>
      </section>

      <section
        className="rl-overview-section"
        aria-labelledby="resource-categories"
      >
        <h2 id="resource-categories">{t("overview.explore")}</h2>
        <p>{t("overview.exploreIntro")}</p>
        {data.statistics.categories === 0 && (
          <p className="rl-overview-note">{t("overview.emptyCategories")}</p>
        )}
        {data.groups
          .filter((group) => group.categories.length > 0)
          .map(({ space, categories }) => (
            <div className="rl-overview-group" key={space.id}>
              <h3>
                <Link to={`/resource/spaces/${encodeURIComponent(space.id)}`}>
                  {name(space.name)}
                </Link>
              </h3>
              <ul className="rl-overview-categories">
                {categories.map(({ category, count, topics, examples }) => (
                  <li key={category.id}>
                    <Link
                      to={`/resource/spaces/${encodeURIComponent(space.id)}/${encodeURIComponent(category.id)}`}
                    >
                      <Folder size={18} aria-hidden="true" />
                      <div>
                        <h4>{name(category.name)}</h4>
                        <p>
                          {topics.length
                            ? names.format(topics.map(name))
                            : examples.length
                              ? names.format(examples)
                              : t("overview.emptyCategory")}
                        </p>
                        <small>{t("overview.resourceCount", { count })}</small>
                      </div>
                      <ArrowRight
                        className="rl-overview-category-arrow"
                        size={16}
                        aria-hidden="true"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
      </section>

      <section className="rl-overview-section" aria-labelledby="resource-types">
        <h2 id="resource-types">{t("overview.types")}</h2>
        <p>{t("overview.typesIntro")}</p>
        {data.types.length === 0 ? (
          <p>{t("overview.emptyLibrary")}</p>
        ) : (
          <dl className="rl-overview-types">
            {data.types.map((type) => (
              <div key={type}>
                <dt>{resourceTypeLabel(type, zh)}</dt>
                <dd>{t(`overview.type.${type}`)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      <section className="rl-overview-section" aria-labelledby="resource-usage">
        <h2 id="resource-usage">{t("overview.howTo")}</h2>
        <ol className="rl-overview-usage">
          {["browse", "search", "tags", "access", "add"].map((step) => (
            <li key={step}>
              <h3>{t(`overview.use.${step}`)}</h3>
              <p>{t(`overview.use.${step}Description`)}</p>
              {step === "add" && (
                <Link to="/resource/all">
                  {t("lib.all")}
                  <ArrowRight size={14} aria-hidden="true" />
                </Link>
              )}
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
