/**
 * @file Local command browsing, category filtering and details orchestration; command
 * text is never executed.
 *
 * 本地命令浏览、分类筛选及详情协调；不执行命令文本。
 */
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Info, Star, X } from "lucide-react";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import { useToolActivity } from "../../hooks/useToolActivity";
import {
  commandCategories,
  commandSubcategoriesByCategory,
  commands,
} from "./data";
import { filterCommands, shouldFocusSearch } from "./filter";
import type { CommandEntry } from "./types";
import { CommandCode } from "../../components/ui/CommandCode";
import CommandDetailsDialog, {
  CommandRiskNotice,
} from "./CommandDetailsDialog";
import "./commands.css";

/**
 * Render one command summary/risk notice; onDetails supplies entry/trigger for focus
 * restoration.
 *
 * 展示单条命令摘要与风险提示；onDetails 同时上报条目及触发按钮，用于详情关闭后的焦点恢复。
 * Header owns name/details; Body owns code/description, independently of command width.
 * 顶部承载名称与详情操作，内容区承载命令及说明，命令宽度不参与顶部布局。
 * Layout inspired by Uiverse.io by Yaya12085 — https://uiverse.io/Yaya12085
 */
function CommandRow({
  entry,
  onDetails,
}: {
  entry: CommandEntry;
  onDetails: (entry: CommandEntry, trigger: HTMLButtonElement) => void;
}) {
  const { t, i18n } = useTranslation("tools");
  const language = i18n.resolvedLanguage === "zh-CN" ? "zh" : "en";
  return (
    <article className="command-row">
      <div className="command-heading">
        <h3>{entry.name[language]}</h3>
        <button
          className="command-details-trigger"
          type="button"
          aria-haspopup="dialog"
          aria-label={`${t("cheatsheet.details")}: ${entry.name[language]}`}
          title={t("cheatsheet.details")}
          onClick={(event) => onDetails(entry, event.currentTarget)}
        >
          <Info size={18} aria-hidden="true" />
        </button>
      </div>
      <div className="command-row-body">
        <CommandCode
          code={entry.command}
          size="md"
          highlight={
            entry.category !== "http-status" && entry.category !== "mime-types"
          }
          language={
            entry.category === "powershell" || entry.id === "system-stop-win"
              ? "powershell"
              : entry.category === "http-status" ||
                  entry.category === "mime-types"
                ? "plain"
                : "bash"
          }
        />
        {entry.description[language] && (
          <p className="command-description">{entry.description[language]}</p>
        )}
        <CommandRiskNotice entry={entry} />
      </div>
    </article>
  );
}

/**
 * Manage local search/category/details state; useToolActivity owns favorites/recent
 * visits. Initially select the first category; grouping follows catalog order and counts
 * use unfiltered entries.
 *
 * 命令速查页：本地 State 管理搜索、分类与详情选择，useToolActivity 管理工具级收藏和访问记录。
 * 初始选择首个分类；结果依照 commandCategories 顺序分组，分类数量始终统计原始目录。
 */
export default function CommandCheatSheet() {
  const { t, i18n } = useTranslation(["tools", "resources"]);
  const language = i18n.resolvedLanguage === "zh-CN" ? "zh" : "en";
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<string>(commandCategories[0].id);
  const [subcategory, setSubcategory] = useState<string>("all");
  const selectCategory = (nextCategory: string) => {
    setCategory(nextCategory);
    setSubcategory("all");
  };
  /*
   * Retain entry and actual trigger; clearing selection unmounts the dialog and runs
   * cleanup/focus restoration.
   *
   * 保存条目和实际触发元素；置空会卸载 dialog，触发其清理与焦点恢复。
   */
  const [selection, setSelection] = useState<{
    entry: CommandEntry;
    trigger: HTMLButtonElement;
  } | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const activity = useToolActivity("command-cheatsheet", true);
  /*
   * Do not intercept slash while details are open; replace the listener on selection
   * changes to avoid stale closures.
   *
   * 详情打开期间不接管斜杠；selection 变化时替换监听器，清理旧闭包。
   */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (
        !selection &&
        shouldFocusSearch(
          event,
          event.target instanceof Element ? event.target : null,
        )
      ) {
        event.preventDefault();
        input.current?.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [selection]);
  const activeSubcategories = commandSubcategoriesByCategory[category] ?? [];
  const categoryResults = filterCommands(commands, query, category);
  const results =
    subcategory === "all" || !activeSubcategories.length
      ? categoryResults
      : categoryResults.filter((entry) => entry.subcategory === subcategory);
  const categoryOptions = commandCategories.map((item) => ({
    id: item.id,
    name: item.name[language],
    count: commands.filter((entry) => entry.category === item.id).length,
  }));
  return (
    <div className="command-page">
      <ToolPageLayout
        title={t("command-cheatsheet.name")}
        description={t("command-cheatsheet.description")}
      >
        <div className="command-sheet command-layout">
          <div className="command-content">
            <div className="command-toolbar">
              <label htmlFor="command-search" className="sr-only">
                {t("cheatsheet.search")}
              </label>
              <div className="command-search">
                <input
                  id="command-search"
                  ref={input}
                  type="search"
                  placeholder={t("cheatsheet.search")}
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  aria-keyshortcuts="/"
                />
                <button
                  className="command-clear"
                  type="button"
                  aria-label={t("cheatsheet.clear")}
                  title={t("cheatsheet.clear")}
                  disabled={!query}
                  onClick={() => {
                    setQuery("");
                    input.current?.focus();
                  }}
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>
              <div className="command-results-bar">
                <p className="command-count" role="status">
                  {t("cheatsheet.count", { count: results.length })}
                </p>
                <button
                  className="command-favorite"
                  type="button"
                  aria-pressed={activity.favorite}
                  aria-label={t(
                    activity.favorite
                      ? "cheatsheet.unfavorite"
                      : "cheatsheet.favorite",
                  )}
                  title={t(
                    activity.favorite
                      ? "cheatsheet.unfavorite"
                      : "cheatsheet.favorite",
                  )}
                  onClick={activity.toggleFavorite}
                >
                  <Star
                    size={16}
                    fill={activity.favorite ? "currentColor" : "none"}
                    aria-hidden="true"
                  />
                </button>
                <ToolHelpButton toolId="command-cheatsheet" />
              </div>
            </div>
            <div className="command-mobile-categories">
              <label htmlFor="command-category-select">
                {t("cheatsheet.categories")}
              </label>
              <select
                id="command-category-select"
                value={category}
                onChange={(event) => selectCategory(event.target.value)}
              >
                {categoryOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.count})
                  </option>
                ))}
              </select>
            </div>
            {activity.error && (
              <p role="alert">
                {t("resources:lib.operationFailed")} {activity.error}
              </p>
            )}
            {activeSubcategories.length > 0 && (
              <div
                className="command-subcategory-bar"
                role="group"
                aria-label={t("cheatsheet.subcategories")}
              >
                <button
                  type="button"
                  className="command-subcategory-chip"
                  aria-pressed={subcategory === "all"}
                  onClick={() => setSubcategory("all")}
                >
                  <span>{t("cheatsheet.all")}</span>
                  <span>{categoryResults.length}</span>
                </button>
                {activeSubcategories.map((sub) => {
                  const subCount = categoryResults.filter(
                    (entry) => entry.subcategory === sub.id,
                  ).length;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      className="command-subcategory-chip"
                      aria-pressed={subcategory === sub.id}
                      onClick={() => setSubcategory(sub.id)}
                    >
                      <span>{sub.name[language]}</span>
                      <span>{subCount}</span>
                    </button>
                  );
                })}
              </div>
            )}
            {/* The empty state reflects both category selection and query filtering.
                空状态同时反映分类选择及查询筛选。 */}
            {!results.length && (
              <div className="empty-state">
                <div>
                  <h2>{t("cheatsheet.empty")}</h2>
                  <p>{t("cheatsheet.emptyHelp")}</p>
                </div>
              </div>
            )}
            {activeSubcategories.length > 0
              ? activeSubcategories.map((sub) => {
                  const entries = results.filter(
                    (entry) => entry.subcategory === sub.id,
                  );
                  return entries.length ? (
                    <section
                      className="command-group command-group--subtitled"
                      key={sub.id}
                      aria-labelledby={`commands-${sub.id}`}
                    >
                      <div className="command-group-heading">
                        <h2 id={`commands-${sub.id}`}>{sub.name[language]}</h2>
                        <span>
                          {t("cheatsheet.count", { count: entries.length })}
                        </span>
                      </div>
                      {entries.map((entry) => (
                        <CommandRow
                          key={entry.id}
                          entry={entry}
                          onDetails={(entry, trigger) =>
                            setSelection({ entry, trigger })
                          }
                        />
                      ))}
                    </section>
                  ) : null;
                })
              : commandCategories.map((item) => {
                  const entries = results.filter(
                    (entry) => entry.category === item.id,
                  );
                  return entries.length ? (
                    <section
                      className="command-group"
                      key={item.id}
                      aria-labelledby={`commands-${item.id}`}
                    >
                      <div className="sr-only">
                        <h2 id={`commands-${item.id}`}>{item.name[language]}</h2>
                        <span>
                          {t("cheatsheet.count", { count: entries.length })}
                        </span>
                      </div>
                      {entries.map((entry) => (
                        <CommandRow
                          key={entry.id}
                          entry={entry}
                          onDetails={(entry, trigger) =>
                            setSelection({ entry, trigger })
                          }
                        />
                      ))}
                    </section>
                  ) : null;
                })}
          </div>
          <aside
            className="command-sidebar"
            aria-labelledby="command-category-title"
          >
            <h2 id="command-category-title">{t("cheatsheet.categories")}</h2>
            <nav
              className="command-category-list"
              aria-label={t("cheatsheet.categories")}
            >
              {categoryOptions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={category === item.id}
                  onClick={() => selectCategory(item.id)}
                >
                  <span>{item.name}</span>
                  <span>{item.count}</span>
                </button>
              ))}
            </nav>
          </aside>
          {/* Mount details only while selected; retain the triggering button for focus restoration.
              仅在选中时挂载详情，保留触发按钮用于焦点恢复。 */}
          {selection && (
            <CommandDetailsDialog
              key={selection.entry.id}
              entry={selection.entry}
              trigger={selection.trigger}
              onClose={() => setSelection(null)}
            />
          )}
        </div>
      </ToolPageLayout>
    </div>
  );
}
