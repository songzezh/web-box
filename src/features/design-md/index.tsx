/**
 * @file Design.md Generator tool workspace.
 * Uses an extensible mode-tab architecture with "record" (migrated from Prompt & Skill)
 * as the default foundational mode, ready for future generator modes.
 *
 * Design.md 生成工具主页面：采用可扩展模式 Tab 架构，以“记录 Design.md”作为默认铺底类型，
 * 便于后续平滑扩展自动生成等新模式。
 */
import {
  lazy,
  Suspense,
  useDeferredValue,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowDownWideNarrow, Menu } from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolHelpButton } from "../../components/help";
import { useTheme } from "../../hooks/useTheme";
import { mergeTypographySectionIntoDesignMd } from "../../utils/typography/designMdBridge";
import type { DesignMdRouteState } from "../../types/typography";
import {
  SidebarContainer,
  SidebarDrawer,
} from "../../components/ui/Sidebar/Sidebar";
import {
  DEFAULT_DESIGN_MD_CATEGORY_ID,
  DEFAULT_DESIGN_MD_MODE,
  DESIGN_MD_STORAGE_KEY,
  LEGACY_DEVELOPMENT_STORAGE_KEY,
  designMdStarterTemplate,
  enabledDesignMdModes,
  getDesignMdModeConfig,
} from "./config";
import {
  emptyDesignMdLibrary,
  emptyDesignMdQuery,
  filterDesignMdRecords,
  newDesignMdRecord,
  parseDesignMdLibrary,
} from "./domain";
import {
  exportDesignMdLibrary,
  readDesignMdLibrary,
  writeDesignMdLibrary,
} from "./storage";
import { useDesignMdTranslation } from "./i18n";
import { DesignMdSidebar } from "./components/DesignMdSidebar";
import { DesignMdCard } from "./components/DesignMdCard";
import type { DesignMdLibrary, DesignMdMode, DesignMdRecord } from "./types";
import "../prompt-skill/prompts.css";
import "./design-md.css";

const DesignMdDetailModal = lazy(
  () => import("./components/DesignMdDetailModal"),
);
const DesignMdForm = lazy(() => import("./components/DesignMdForm"));

export default function DesignMdGenerator() {
  const { label } = useDesignMdTranslation();
  const { resolvedTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
  const pageId = useId();
  const consumedLocationKey = useRef<string | null>(null);
  const [library, setLibrary] = useState<DesignMdLibrary>(emptyDesignMdLibrary);
  const libraryRef = useRef(library);
  const labelRef = useRef(label);
  useEffect(() => {
    libraryRef.current = library;
    labelRef.current = label;
  });
  const [query, setQuery] = useState(emptyDesignMdQuery);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [sort, setSort] = useState("updated");
  const [limit, setLimit] = useState(24);
  const [detail, setDetail] = useState<DesignMdRecord | null>(null);
  const [editor, setEditor] = useState<{
    record: DesignMdRecord;
    isNew: boolean;
  } | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState<{ recordId?: string } | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const listViewport = useRef<HTMLDivElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const noticeTimer = useRef<ReturnType<typeof setTimeout> | undefined>(
    undefined,
  );

  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => {
      if (media.matches) setNavigationOpen(false);
    };
    media.addEventListener("change", closeOnDesktop);
    return () => media.removeEventListener("change", closeOnDesktop);
  }, []);

  useEffect(() => () => clearTimeout(noticeTimer.current), []);

  useEffect(() => {
    if (!storageReady) return;
    const routeState = (location.state ?? null) as DesignMdRouteState | null;
    if (
      !routeState ||
      (routeState.source !== "typography-writeback" &&
        routeState.source !== "typography-send") ||
      consumedLocationKey.current === location.key
    ) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled || consumedLocationKey.current === location.key) return;
      consumedLocationKey.current = location.key;

      const currentLib = libraryRef.current;
      const translate = labelRef.current;

      if (routeState.source === "typography-writeback") {
        const target = currentLib.records.find(
          (item) =>
            item.id === routeState.targetSpecId &&
            !currentLib.deletedIds.includes(item.id),
        );
        if (target) {
          const isReadOnlyPreset =
            Boolean(routeState.isPreset) ||
            target.tags.includes("preset") ||
            target.tags.includes("readonly");
          const nextContent = mergeTypographySectionIntoDesignMd(
            target.content,
            routeState.markdownSection,
          );
          const now = new Date().toISOString();

          if (isReadOnlyPreset) {
            // Fork a mutable copy and apply partial typography update without mutating the preset
            const forked: DesignMdRecord = {
              ...structuredClone(target),
              id: crypto.randomUUID(),
              title: `${target.title} (Copy)`,
              titleZh: target.titleZh ? `${target.titleZh}（副本）` : undefined,
              tags: target.tags.filter(
                (tag) => tag !== "preset" && tag !== "readonly",
              ),
              content: nextContent,
              createdAt: now,
              updatedAt: now,
            };
            const nextLib: DesignMdLibrary = {
              ...currentLib,
              records: [...currentLib.records, forked],
              deletedIds: currentLib.deletedIds.filter((id) => id !== forked.id),
            };
            try {
              writeDesignMdLibrary(nextLib);
              setLibrary(nextLib);
              setDetail(forked);
              toast.success(translate("writebackPresetForked"));
            } catch {
              setEditor({ isNew: true, record: forked });
              toast.success(translate("writebackPresetForked"));
            }
          } else {
            // Partial in-place typography update preserving colors, radii, shadows, and Do's/Don'ts
            const updated: DesignMdRecord = {
              ...target,
              content: nextContent,
              updatedAt: now,
            };
            const nextLib: DesignMdLibrary = {
              ...currentLib,
              records: [
                ...currentLib.records.filter((item) => item.id !== updated.id),
                updated,
              ],
              deletedIds: currentLib.deletedIds.filter((id) => id !== updated.id),
            };
            try {
              writeDesignMdLibrary(nextLib);
              setLibrary(nextLib);
              setDetail(updated);
              toast.success(
                translate("writebackApplied", { title: updated.title }),
              );
            } catch {
              setEditor({ isNew: false, record: updated });
              toast.success(
                translate("writebackApplied", { title: updated.title }),
              );
            }
          }
        } else {
          const mergedContent = mergeTypographySectionIntoDesignMd(
            designMdStarterTemplate,
            routeState.markdownSection,
          );
          setEditor({
            isNew: true,
            record: newDesignMdRecord({
              mode: DEFAULT_DESIGN_MD_MODE,
              categoryId: "typography",
              title: routeState.targetSpecName || "Typography Spec",
              description: translate("importedFromTypography"),
              tags: ["typography", "design-tokens"],
              content: mergedContent,
            }),
          });
          toast.success(translate("importedFromTypography"));
        }
      } else {
        const mergedContent = mergeTypographySectionIntoDesignMd(
          designMdStarterTemplate,
          routeState.markdownSection,
        );
        setEditor({
          isNew: true,
          record: newDesignMdRecord({
            mode: DEFAULT_DESIGN_MD_MODE,
            categoryId: "typography",
            title: `${routeState.presetName} — Typography`,
            description: translate("importedFromTypography"),
            tags: ["typography", "design-tokens"],
            content: mergedContent,
          }),
        });
        toast.success(translate("importedFromTypography"));
      }

      // Clear route state immediately after consumption to prevent duplicate overwrite on refresh
      navigate(location.pathname, { replace: true, state: null });
    });

    return () => {
      cancelled = true;
    };
  }, [storageReady, location.key, location.pathname, location.state, navigate]);

  useEffect(() => {
    const load = () => {
      try {
        setLibrary(readDesignMdLibrary());
        setStorageReady(true);
        setError("");
      } catch {
        setStorageReady(false);
        setError("storageError");
      }
    };
    load();
    const listener = (e: StorageEvent) => {
      if (
        e.key === DESIGN_MD_STORAGE_KEY ||
        e.key === LEGACY_DEVELOPMENT_STORAGE_KEY ||
        e.key === null
      )
        load();
    };
    window.addEventListener("storage", listener);
    return () => window.removeEventListener("storage", listener);
  }, []);

  const records = useMemo(
    () =>
      library.records.filter(
        (record) => !library.deletedIds.includes(record.id),
      ),
    [library],
  );

  const deferredQuery = useDeferredValue(query);
  const results = useMemo(
    () =>
      filterDesignMdRecords(records, deferredQuery).sort((a, b) =>
        sort === "az"
          ? a.title.localeCompare(b.title)
          : sort === "created"
            ? b.createdAt.localeCompare(a.createdAt)
            : b.updatedAt.localeCompare(a.updatedAt),
      ),
    [records, deferredQuery, sort],
  );

  const tags = useMemo(
    () =>
      [
        ...new Set(
          records
            .filter(
              (record) => query.mode === "all" || record.mode === query.mode,
            )
            .flatMap((record) => record.tags),
        ),
      ].sort(),
    [records, query.mode],
  );

  const updateQuery = (patch: Partial<typeof query>) => {
    setQuery((prev) => ({ ...prev, ...patch }));
    setLimit(24);
    if (listViewport.current) listViewport.current.scrollTop = 0;
  };

  function commit(next: DesignMdLibrary) {
    if (!storageReady) throw new Error("Storage unavailable");
    writeDesignMdLibrary(next);
    setLibrary(next);
    setError("");
  }

  function save(record: DesignMdRecord) {
    try {
      commit({
        ...library,
        records: [
          ...library.records.filter((item) => item.id !== record.id),
          record,
        ],
        deletedIds: library.deletedIds.filter((id) => id !== record.id),
      });
      setEditor(null);
      return true;
    } catch {
      setError("error");
      return false;
    }
  }

  function duplicateRecord(record: DesignMdRecord) {
    const timestamp = new Date().toISOString();
    if (
      save({
        ...structuredClone(record),
        id: crypto.randomUUID(),
        title: `${record.title} (copy)`,
        titleZh: record.titleZh ? `${record.titleZh}（副本）` : undefined,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
    )
      setDetail(null);
  }

  function removeRecord(record: DesignMdRecord) {
    if (!window.confirm(label("confirmDelete"))) return;
    try {
      commit({
        ...library,
        records: library.records.filter((item) => item.id !== record.id),
        deletedIds: [...new Set([...library.deletedIds, record.id])],
      });
      setDetail(null);
    } catch {
      setError("error");
    }
  }

  async function copyText(text: string, recordId?: string) {
    try {
      await navigator.clipboard.writeText(text);
      clearTimeout(noticeTimer.current);
      setNotice({ recordId });
      noticeTimer.current = setTimeout(() => setNotice(null), 2000);
    } catch {
      setError("error");
    }
  }

  function exportData() {
    setBusy(true);
    try {
      const text = exportDesignMdLibrary(
        records,
        library.deletedIds,
        library.migratedLegacyIds,
      );
      const url = URL.createObjectURL(
        new Blob([text], { type: "application/json" }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = "design-md-v1.json";
      anchor.click();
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
      const imported = parseDesignMdLibrary(JSON.parse(await file.text()));
      const merged = new Map(library.records.map((item) => [item.id, item]));
      imported.records.forEach((item) => merged.set(item.id, item));
      commit({
        ...library,
        records: [...merged.values()],
        deletedIds: [
          ...new Set([...library.deletedIds, ...imported.deletedIds]),
        ].filter((id) => !imported.records.some((item) => item.id === id)),
        migratedLegacyIds: [
          ...new Set([
            ...library.migratedLegacyIds,
            ...imported.migratedLegacyIds,
          ]),
        ],
      });
    } catch {
      setError("error");
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  const tabs: Array<"all" | DesignMdMode> = [
    ...enabledDesignMdModes.map((mode) => mode.id),
    "all",
  ];

  const changeMode = (mode: "all" | DesignMdMode) => {
    const nextItems = records.filter(
      (item) => mode === "all" || item.mode === mode,
    );
    updateQuery({
      mode,
      tag: nextItems.some((item) => item.tags.includes(query.tag))
        ? query.tag
        : "",
    });
  };

  const addRecord = () => {
    const mode: DesignMdMode =
      query.mode === "all" ? DEFAULT_DESIGN_MD_MODE : query.mode;
    setEditor({
      isNew: true,
      record: newDesignMdRecord({
        mode,
        categoryId: query.categoryId || DEFAULT_DESIGN_MD_CATEGORY_ID,
      }),
    });
  };

  const hasFilters = Boolean(
    query.search ||
    query.categoryId ||
    query.tag ||
    query.mode !== DEFAULT_DESIGN_MD_MODE,
  );

  const navigation = (mobile = false) => (
    <DesignMdSidebar
      headingLevel={mobile ? "h2" : "h1"}
      categoryId={query.categoryId}
      tags={tags}
      selectedTag={query.tag}
      tagsOpen={tagsOpen}
      onTagsOpen={setTagsOpen}
      onTag={(tag) => updateQuery({ tag })}
      onSelectCategory={(categoryId) => {
        updateQuery({ categoryId });
        if (mobile) setNavigationOpen(false);
      }}
    />
  );

  return (
    <section
      className="ip-page dm-page sidebar-layout"
      aria-label={label("title")}
    >
      <Toaster position="bottom-right" theme={resolvedTheme} richColors />
      <SidebarContainer className="ip-sidebar">{navigation()}</SidebarContainer>

      <div className="ip-main">
        <div className="ip-toolbar">
          <button
            type="button"
            className="ip-navigation-trigger"
            title={label("categories")}
            aria-label={label("categories")}
            aria-haspopup="dialog"
            onClick={() => setNavigationOpen(true)}
          >
            <Menu size={18} />
          </button>
          <input
            type="search"
            aria-label={label("search")}
            placeholder={label("search")}
            value={query.search}
            onChange={(e) => updateQuery({ search: e.target.value })}
          />
          <button
            type="button"
            className="ip-primary"
            disabled={!storageReady}
            onClick={addRecord}
          >
            + {label("add")}
          </button>
        </div>

        <div className="ip-tabs-row">
          <div
            className="ip-type-tabs"
            role="tablist"
            aria-label={label("modes")}
          >
            {tabs.map((tab, index) => (
              <button
                key={tab}
                type="button"
                id={`${pageId}-tab-${tab}`}
                role="tab"
                aria-selected={query.mode === tab}
                aria-controls={`${pageId}-results`}
                tabIndex={query.mode === tab ? 0 : -1}
                onClick={() => changeMode(tab)}
                onKeyDown={(e) => {
                  const next =
                    e.key === "ArrowRight"
                      ? (index + 1) % tabs.length
                      : e.key === "ArrowLeft"
                        ? (index + tabs.length - 1) % tabs.length
                        : e.key === "Home"
                          ? 0
                          : e.key === "End"
                            ? tabs.length - 1
                            : -1;
                  if (next >= 0) {
                    e.preventDefault();
                    changeMode(tabs[next]);
                    document
                      .getElementById(`${pageId}-tab-${tabs[next]}`)
                      ?.focus();
                  }
                }}
              >
                {tab === "all"
                  ? label("all")
                  : label(getDesignMdModeConfig(tab).labelKey)}
              </button>
            ))}
          </div>

          <details className="ip-sort-menu">
            <summary title={label("sort")} aria-label={label("sort")}>
              <ArrowDownWideNarrow size={18} />
            </summary>
            <div className="ip-menu">
              {["updated", "az", "created"].map((value) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={sort === value}
                  onClick={(e) => {
                    setSort(value);
                    setLimit(24);
                    e.currentTarget.closest("details")?.removeAttribute("open");
                  }}
                >
                  {label(value)}
                </button>
              ))}
            </div>
          </details>

          <details>
            <summary title={label("more")} aria-label={label("more")}>
              ···
            </summary>
            <div className="ip-menu">
              <button
                type="button"
                disabled={busy || !storageReady}
                onClick={() => fileInput.current?.click()}
              >
                {label("import")}
              </button>
              <button type="button" disabled={busy} onClick={exportData}>
                {label("export")}
              </button>
              <p>{label("importHelp")}</p>
            </div>
          </details>

          <ToolHelpButton toolId="design-md" />

          <input
            ref={fileInput}
            hidden
            type="file"
            accept="application/json,.json"
            onChange={(e) => void importData(e.target.files?.[0])}
          />
        </div>

        <div
          ref={listViewport}
          className="ip-results"
          id={`${pageId}-results`}
          role="tabpanel"
          aria-labelledby={`${pageId}-tab-${query.mode}`}
        >
          {error && <p role="alert">{label(error)}</p>}
          <p role="status">
            {notice ? `${label("copied")} · ` : ""}
            {label("count", { count: results.length })}
          </p>

          {!!results.length && (
            <div className="prompt-skill-grid">
              {results.slice(0, limit).map((record) => (
                <DesignMdCard
                  key={record.id}
                  record={record}
                  open={() => setDetail(record)}
                  copy={() => void copyText(record.content, record.id)}
                  copied={notice?.recordId === record.id}
                />
              ))}
            </div>
          )}

          {!results.length && (
            <div className="ip-empty">
              <p>{label(records.length ? "empty" : "emptyLibrary")}</p>
              <div className="dm-empty-actions">
                {hasFilters ? (
                  <button
                    type="button"
                    onClick={() => updateQuery(emptyDesignMdQuery())}
                  >
                    {label("reset")}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={!storageReady}
                    onClick={addRecord}
                  >
                    {label("add")}
                  </button>
                )}
              </div>
            </div>
          )}

          {results.length > limit && (
            <button type="button" onClick={() => setLimit(limit + 24)}>
              {label("loadMore")}
            </button>
          )}
        </div>
      </div>

      {navigationOpen && (
        <SidebarDrawer
          title={label("title")}
          closeLabel={label("close")}
          close={() => setNavigationOpen(false)}
        >
          {navigation(true)}
        </SidebarDrawer>
      )}

      {detail && (
        <Suspense fallback={<p>{label("loading")}</p>}>
          <DesignMdDetailModal
            key={detail.id}
            record={detail}
            close={() => setDetail(null)}
            copy={(text) => void copyText(text)}
            canManage={storageReady}
            edit={() => {
              setDetail(null);
              setEditor({ record: detail, isNew: false });
            }}
            duplicate={() => duplicateRecord(detail)}
            remove={() => removeRecord(detail)}
          />
        </Suspense>
      )}

      {editor && (
        <Suspense fallback={<p>{label("loading")}</p>}>
          <DesignMdForm
            key={editor.record.id}
            record={editor.record}
            isNew={editor.isNew}
            close={() => setEditor(null)}
            save={save}
          />
        </Suspense>
      )}
    </section>
  );
}
