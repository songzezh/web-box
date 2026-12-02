import {
  lazy,
  Suspense,
  useEffect,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from "react";
import { categoriesFor, domainConfigs } from "./config";
import type { PromptSkillDomain } from "./types";
import { useCases } from "./data/useCases";
import { styles } from "./data/styles";
import { inputTypes } from "./data/inputTypes";
import { outputTypes } from "./data/outputTypes";
import { models } from "./data/models";
import { loadResources } from "./data/load";
import {
  resourceContent,
  emptyLibrary,
  emptyQuery,
  filterResources,
  parseResourceLibrary,
} from "./domain";
import {
  exportLibrary,
  readLibrary,
  restoreMedia,
  writeLibrary,
} from "./storage";
import { usePromptSkillTranslation } from "./i18n";
import type { PromptSkillResource, PromptSkillLibrary } from "./types";
import { PromptSkillCard } from "./components/PromptSkillCard";
const ResourceDetailModal = lazy(
  () => import("./components/ResourceDetailModal"),
);
const ResourceForm = lazy(() => import("./components/ResourceForm"));
import { newPrompt } from "./newPrompt";
import "./prompts.css";
/** One query owns all facets; immutable seed + local overlay avoids seed duplication.
 * 所有维度共享查询状态；不可变内置数据与本地覆盖层合并，避免重复存储种子。
 * Persist before publishing React state, so quota errors never claim a successful save.
 * 写入成功后才更新 React 状态，避免配额错误造成虚假保存。 */
export default function PromptSkill({
  domain = "image-design",
}: {
  domain?: PromptSkillDomain;
}) {
  return <PromptSkillPage key={domain} domain={domain} />;
}
function PromptSkillPage({ domain }: { domain: PromptSkillDomain }) {
  const { label, localized } = usePromptSkillTranslation();
  const [seeds, setSeeds] = useState<PromptSkillResource[] | null>(null);
  const [library, setLibrary] = useState<PromptSkillLibrary>(emptyLibrary);
  const [query, setQuery] = useState(emptyQuery);
  const categories = categoriesFor(domain, query.resourceType);
  const [sort, setSort] = useState("updated");
  const [limit, setLimit] = useState(24);
  const [detail, setDetail] = useState<PromptSkillResource | null>(null);
  const [editor, setEditor] = useState<PromptSkillResource | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ promptId?: string } | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );
  // Reuse the existing live feedback, resetting its short lifetime on each copy.
  // 复用现有即时反馈，每次复制重置短暂显示时间，卸载时清理计时器。
  useEffect(() => () => clearTimeout(noticeTimer.current), []);
  useEffect(() => {
    let active = true;
    void (domain === "image-design" ? loadResources() : Promise.resolve([]))
      .then((data) => {
        if (active) setSeeds(data);
      })
      .catch(() => {
        if (active) setError("error");
      });
    return () => {
      active = false;
    };
  }, [domain]);
  useEffect(() => {
    const read = () => {
      try {
        setLibrary(readLibrary(domain));
        setStorageReady(true);
        setError("");
      } catch {
        setStorageReady(false);
        setError("storageError");
      }
    };
    read();
    const listener = (e: StorageEvent) => {
      if (e.key === domainConfigs[domain].storageKey || e.key === null) read();
    };
    window.addEventListener("storage", listener);
    return () => window.removeEventListener("storage", listener);
  }, [domain]);
  const all = useMemo(() => {
    const overlay = new Map(library.prompts.map((p) => [p.id, p]));
    return [
      ...(seeds ?? []).filter((p) => !overlay.has(p.id)),
      ...library.prompts,
    ].filter((p) => !library.deletedIds.includes(p.id));
  }, [seeds, library]);
  const deferredQuery = useDeferredValue(query);
  const results = useMemo(
    () =>
      filterResources(all, deferredQuery).sort((a, b) =>
        sort === "az"
          ? a.title.localeCompare(b.title)
          : sort === "created"
            ? b.createdAt.localeCompare(a.createdAt)
            : b.updatedAt.localeCompare(a.updatedAt),
      ),
    [all, deferredQuery, sort],
  );
  const updateQuery = (patch: Partial<typeof query>) => {
    setQuery({ ...query, ...patch });
    setLimit(24);
  };
  function commit(next: PromptSkillLibrary) {
    if (!storageReady) throw new Error("Storage unavailable");
    writeLibrary(next, domain);
    setLibrary(next);
    setError("");
  }
  function save(p: PromptSkillResource) {
    try {
      commit({
        ...library,
        prompts: [...library.prompts.filter((x) => x.id !== p.id), p],
        deletedIds: library.deletedIds.filter((id) => id !== p.id),
      });
      setEditor(null);
      return true;
    } catch {
      setError("error");
      return false;
    }
  }
  function duplicatePrompt(p: PromptSkillResource) {
    const timestamp = new Date().toISOString();
    if (
      save({
        ...structuredClone(p),
        id: crypto.randomUUID(),
        title: p.title + " (copy)",
        titleZh: p.titleZh ? p.titleZh + "（副本）" : undefined,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
    )
      setDetail(null);
  }
  function removePrompt(p: PromptSkillResource) {
    if (!window.confirm(label("confirmDelete"))) return;
    try {
      commit({
        ...library,
        prompts: library.prompts.filter((x) => x.id !== p.id),
        deletedIds: [...new Set([...library.deletedIds, p.id])],
      });
      setDetail(null);
    } catch {
      setError("error");
    }
  }
  async function copy(text: string, promptId?: string) {
    try {
      await navigator.clipboard.writeText(text);
      clearTimeout(noticeTimer.current);
      setNotice({ promptId });
      noticeTimer.current = setTimeout(() => setNotice(null), 2000);
    } catch {
      setError("error");
    }
  }
  async function exportData() {
    setBusy(true);
    try {
      const text = await exportLibrary(all, library.deletedIds);
      const url = URL.createObjectURL(
        new Blob([text], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "prompt-skill-v2.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError("error");
    } finally {
      setBusy(false);
    }
  }
  async function importData(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      const data = await restoreMedia(
        parseResourceLibrary(JSON.parse(await file.text()), domain),
      );
      const merged = new Map(library.prompts.map((p) => [p.id, p]));
      data.prompts.forEach((p) => merged.set(p.id, p));
      commit({
        ...library,
        prompts: [...merged.values()],
        deletedIds: [
          ...new Set([...library.deletedIds, ...data.deletedIds]),
        ].filter((id) => !data.prompts.some((p) => p.id === id)),
      });
    } catch {
      setError("error");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }
  const options = {
    useCases,
    styles,
    inputTypes,
    outputTypes,
    models,
    tags: [...new Set(all.flatMap((p) => p.tags))].map((id) => ({
      id,
      en: id,
      zh: categories.find((c) => c.id === id)?.zh ?? id,
    })),
    language: [
      ...new Set(all.map((p) => p.language).filter((x): x is string => !!x)),
    ].map((id) => ({
      id,
      en: id === "en" ? label("english") : id,
      zh: id === "zh-CN" ? label("chinese") : id,
    })),
  };
  return (
    <section className="ip-page" aria-label={label("title")}>
      <h1 className="ip-title">{label("title")}</h1>
      <div className="ip-toolbar">
        <div
          className="ip-type-filter"
          role="group"
          aria-label={label("resourceType")}
        >
          {["all", ...domainConfigs[domain].supportedTypes].map((type) => (
            <button
              key={type}
              aria-pressed={query.resourceType === type}
              onClick={() =>
                updateQuery({ resourceType: type, task: "all", categoryId: "" })
              }
            >
              {label(type === "all" ? "all" : type + "s")}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label={label("search")}
          placeholder={label("search")}
          value={query.search}
          onChange={(e) => updateQuery({ search: e.target.value })}
        />
        <details className="ip-filter">
          <summary>{label("filters")}</summary>
          <div className="ip-filter-panel">
            {Object.entries(options).map(([key, values]) => (
              <label className="ip-field" key={key}>
                {label(key)}
                <select
                  value={query[key as keyof typeof query]}
                  onChange={(e) => updateQuery({ [key]: e.target.value })}
                >
                  <option value="">{label("all")}</option>
                  {values.map((v) => (
                    <option key={v.id} value={v.id}>
                      {localized(v)}
                    </option>
                  ))}
                </select>
              </label>
            ))}
            {(["hasExample", "hasVariables"] as const).map((key) => (
              <label className="ip-field" key={key}>
                {label(key)}
                <select
                  value={query[key]}
                  onChange={(e) => updateQuery({ [key]: e.target.value })}
                >
                  <option value="">{label("all")}</option>
                  <option value="yes">{label("yes")}</option>
                  <option value="no">{label("no")}</option>
                </select>
              </label>
            ))}
            <button
              onClick={() => {
                setQuery(emptyQuery());
                setLimit(24);
              }}
            >
              {label("reset")}
            </button>
          </div>
        </details>
        <select
          aria-label={label("sort")}
          value={sort}
          onChange={(e) => {
            setSort(e.target.value);
            setLimit(24);
          }}
        >
          <option value="updated">{label("updated")}</option>
          <option value="az">{label("az")}</option>
          <option value="created">{label("created")}</option>
        </select>
        <button
          className="ip-primary"
          disabled={!storageReady}
          onClick={() =>
            setEditor({
              ...newPrompt(),
              domain,
              ...(domain === "development"
                ? {
                    task: "preparation",
                    categoryId: categoriesFor(domain, "prompt")[0].children[0]
                      .id,
                  }
                : {}),
            })
          }
        >
          + {label("add")}
        </button>
        <details>
          <summary aria-label={label("more")}>···</summary>
          <div className="ip-menu">
            <button
              disabled={busy || !storageReady || !seeds}
              onClick={() => input.current?.click()}
            >
              {label("import")}
            </button>
            <button disabled={busy || !seeds} onClick={() => void exportData()}>
              {label("export")}
            </button>
            <p>{label("importHelp")}</p>
          </div>
        </details>
        <input
          ref={input}
          hidden
          type="file"
          accept="application/json,.json"
          onChange={(e) => void importData(e.target.files?.[0])}
        />
      </div>
      <nav className="ip-nav" aria-label={label("category")}>
        {[
          { id: "all", en: label("all"), zh: label("all") },
          ...(domain === "image-design" ? categories : []),
          ...(domain === "image-design"
            ? [
                {
                  id: "templates",
                  en: label("templates"),
                  zh: label("templates"),
                },
              ]
            : []),
        ].map((c) => (
          <button
            key={c.id}
            aria-pressed={query.task === c.id}
            onClick={() => updateQuery({ task: c.id, categoryId: "" })}
          >
            {localized(c)}
          </button>
        ))}
      </nav>
      {domain === "development" && (
        <label className="ip-subcategory">
          {label("category")}
          <select
            value={query.categoryId}
            onChange={(e) => updateQuery({ categoryId: e.target.value })}
          >
            <option value="">{label("all")}</option>
            {categories[0].children.map((c) => (
              <option key={c.id} value={c.id}>
                {localized(c)}
              </option>
            ))}
          </select>
        </label>
      )}
      {domain === "image-design" &&
        categories.some((c) => c.id === query.task) && (
          <label className="ip-subcategory">
            {label("category")}
            <select
              value={query.categoryId}
              onChange={(e) => updateQuery({ categoryId: e.target.value })}
            >
              <option value="">{label("all")}</option>
              {categories
                .find((c) => c.id === query.task)!
                .children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {localized(c)}
                  </option>
                ))}
            </select>
          </label>
        )}
      {error && <p role="alert">{label(error)}</p>}
      <p role="status">
        {notice ? label("copied") + " · " : ""}
        {seeds ? label("count", { count: results.length }) : label("loading")}
      </p>
      <div className="prompt-skill-grid">
        {results.slice(0, limit).map((p) => (
          <PromptSkillCard
            key={p.id}
            prompt={p}
            open={() => setDetail(p)}
            copy={() => void copy(resourceContent(p), p.id)}
            copied={notice?.promptId === p.id}
          />
        ))}
      </div>
      {seeds && !results.length && <p>{label("empty")}</p>}
      {results.length > limit && (
        <button onClick={() => setLimit(limit + 24)}>
          {label("loadMore")}
        </button>
      )}
      {detail && (
        <Suspense fallback={<p>{label("loading")}</p>}>
          <ResourceDetailModal
            key={detail.id}
            prompt={detail}
            close={() => setDetail(null)}
            copy={(text) => void copy(text)}
            canManage={storageReady}
            edit={() => {
              setDetail(null);
              setEditor(detail);
            }}
            duplicate={() => duplicatePrompt(detail)}
            remove={() => removePrompt(detail)}
          />
        </Suspense>
      )}
      {editor && (
        <Suspense fallback={<p>{label("loading")}</p>}>
          <ResourceForm
            key={editor.id}
            prompt={editor}
            close={() => setEditor(null)}
            save={save}
          />
        </Suspense>
      )}
    </section>
  );
}
