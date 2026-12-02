import {
  lazy,
  Suspense,
  useEffect,
  useId,
  useDeferredValue,
  useMemo,
  useRef,
  useState,
} from "react";
import { Modal } from "../resource/components/Modal";
import { ArrowDownWideNarrow, Menu } from "lucide-react";
import { categoriesFor, domainConfigs, typeConfig } from "./config";
import type { PromptSkillDomain } from "./types";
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
  const pageId = useId();
  const [seeds, setSeeds] = useState<PromptSkillResource[] | null>(null);
  const [library, setLibrary] = useState<PromptSkillLibrary>(emptyLibrary);
  const [query, setQuery] = useState(emptyQuery);
  const categories = categoriesFor(domain, query.resourceType);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const listViewport = useRef<HTMLDivElement>(null);
  const [sort, setSort] = useState("updated");
  const [limit, setLimit] = useState(24);
  const [detail, setDetail] = useState<PromptSkillResource | null>(null);
  const [editor, setEditor] = useState<PromptSkillResource | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ promptId?: string } | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => { if (media.matches) setNavigationOpen(false); };
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, []);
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
    if (listViewport.current) listViewport.current.scrollTop = 0;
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
  const tags = useMemo(() => [...new Set(all.filter((p) => query.resourceType === "all" || p.type === query.resourceType).flatMap((p) => p.tags))].sort(), [all, query.resourceType]);
  const hasFilters = Object.entries(query).some(([key, value]) => value !== emptyQuery()[key as keyof typeof query]);
  const changeType = (resourceType: string) => {
    const nextCategories = categoriesFor(domain, resourceType);
    const validCategory = nextCategories.some((c) => c.children.some((child) => child.id === query.categoryId));
    const validTask = query.task === "all" || nextCategories.some((c) => c.id === query.task) || (query.task === "templates" && resourceType !== "skill" && resourceType !== "design");
    const nextItems = all.filter((p) => resourceType === "all" || p.type === resourceType);
    updateQuery({ resourceType, categoryId: validCategory ? query.categoryId : "", task: validTask && (!query.categoryId || validCategory) ? query.task : "all", tags: nextItems.some((p) => p.tags.includes(query.tags)) ? query.tags : "" });
  };
  const add = () => {
    const type = query.resourceType === "all" ? "prompt" : query.resourceType as "prompt" | "skill" | "design";
    const groups = categoriesFor(domain, type);
    const group = groups.find((c) => c.children.some((child) => child.id === query.categoryId)) ?? groups.find((c) => c.id === query.task) ?? groups[0];
    const base = { ...newPrompt(), domain, task: group.id, categoryId: group.children.some((c) => c.id === query.categoryId) ? query.categoryId : group.children[0].id };
    setEditor(type === "prompt" ? base : { ...base, type, content: "" });
  };
  const navigation = (mobile = false) => {
    const select = (task: string, categoryId = "") => {
      updateQuery({ task, categoryId });
      if (mobile) setNavigationOpen(false);
    };
    const item = (id: string, text: string, task: string, child = false) => (
      <button key={id} className={child ? "ip-category-child" : ""} aria-current={(child ? query.categoryId === id : query.task === task && !query.categoryId) ? "true" : undefined} onClick={() => select(task, child ? id : "")}>
        <span>{text}</span>
      </button>
    );
    return <nav className="ip-category-navigation" aria-label={label("category")}>
      <h2>{label("categories")}</h2>
      {item("all", label("allCategories"), "all")}
      {categories.map((group) => domain === "development" ? <div key={group.id}>{group.children.map((c) => item(c.id, localized(c), group.id, true))}</div> : <details key={group.id} open>
        <summary>{localized(group)}</summary>
        {item(group.id, label("all") + " · " + localized(group), group.id)}
        {group.children.map((c) => item(c.id, localized(c), group.id, true))}
      </details>)}
      {domain === "image-design" && query.resourceType !== "skill" && item("templates", label("templates"), "templates")}
      <button className="ip-tags-toggle" aria-expanded={tagsOpen} onClick={() => setTagsOpen(!tagsOpen)}>{label("tags")} {query.tags ? "· 1" : ""}<span aria-hidden="true">{tagsOpen ? "⌄" : "›"}</span></button>
      {tagsOpen && <div className="ip-tag-list">
        {query.tags && <button onClick={() => updateQuery({ tags: "" })}>{label("clearTags")}</button>}
        {tags.map((tag) => <button key={tag} aria-pressed={query.tags === tag} onClick={() => updateQuery({ tags: query.tags === tag ? "" : tag })}>{tag}</button>)}
      </div>}
    </nav>;
  };
  return (
    <section className="ip-page" aria-label={label("title")}>
      <aside className="ip-sidebar">{navigation()}</aside>
      <div className="ip-main">
      <div className="ip-toolbar">
        <button className="ip-navigation-trigger" title={label("categories")} aria-label={label("categories")} aria-haspopup="dialog" onClick={() => setNavigationOpen(true)}><Menu size={18} /></button>
        <input type="search" aria-label={label("search")} placeholder={label("search")} value={query.search} onChange={(e) => updateQuery({ search: e.target.value })} />
        <button className="ip-primary" disabled={!storageReady} onClick={add}>+ {label("add")}</button>
      </div>
      <div className="ip-tabs-row">
        <div className="ip-type-tabs" role="tablist" aria-label={label("resourceType")}>
          {["all", ...domainConfigs[domain].supportedTypes].map((type, index, tabs) => <button key={type} id={`${pageId}-tab-${type}`} role="tab" aria-selected={query.resourceType === type} aria-controls={`${pageId}-results`} tabIndex={query.resourceType === type ? 0 : -1} onClick={() => changeType(type)} onKeyDown={(e) => {
            const next = e.key === "ArrowRight" ? (index + 1) % tabs.length : e.key === "ArrowLeft" ? (index + tabs.length - 1) % tabs.length : e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : -1;
            if (next >= 0) { e.preventDefault(); changeType(tabs[next]); document.getElementById(`${pageId}-tab-${tabs[next]}`)?.focus(); }
          }}>{type === "all" ? label("all") : typeConfig[type as keyof typeof typeConfig].label}</button>)}
        </div>
        <details className="ip-sort-menu"><summary title={label("sort")} aria-label={label("sort")}><ArrowDownWideNarrow size={18} /></summary><div className="ip-menu">
          {["updated", "az", "created"].map((value) => <button key={value} aria-pressed={sort === value} onClick={(e) => { setSort(value); setLimit(24); e.currentTarget.closest("details")?.removeAttribute("open"); }}>{label(value)}</button>)}
        </div></details>
        <details><summary title={label("more")} aria-label={label("more")}>···</summary><div className="ip-menu">
          <button disabled={busy || !storageReady || !seeds} onClick={() => input.current?.click()}>{label("import")}</button>
          <button disabled={busy || !seeds} onClick={() => void exportData()}>{label("export")}</button><p>{label("importHelp")}</p>
        </div></details>
        <input ref={input} hidden type="file" accept="application/json,.json" onChange={(e) => void importData(e.target.files?.[0])} />
      </div>
      <div ref={listViewport} className="ip-results" id={`${pageId}-results`} role="tabpanel" aria-labelledby={`${pageId}-tab-${query.resourceType}`}>
      {error && <p role="alert">{label(error)}</p>}
      <p role="status">{notice ? label("copied") + " · " : ""}{seeds ? label("count", { count: results.length }) : label("loading")}</p>
      {!!results.length && <div className="prompt-skill-grid">{results.slice(0, limit).map((p) => <PromptSkillCard key={p.id} prompt={p} open={() => setDetail(p)} copy={() => void copy(resourceContent(p), p.id)} copied={notice?.promptId === p.id} />)}</div>}
      {seeds && !results.length && <div className="ip-empty"><p>{label(all.length ? "empty" : "emptyLibrary")}</p>{hasFilters ? <button onClick={() => updateQuery(emptyQuery())}>{label("reset")}</button> : !all.length && <button disabled={!storageReady} onClick={add}>{label("add")}</button>}</div>}
      {results.length > limit && <button onClick={() => setLimit(limit + 24)}>{label("loadMore")}</button>}
      </div>
      </div>
      {navigationOpen && <Modal title={label("categories")} className="ip-navigation-drawer" close={() => setNavigationOpen(false)}>{navigation(true)}</Modal>}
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
