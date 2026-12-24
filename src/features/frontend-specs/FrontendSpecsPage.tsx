/**
 * @file Frontend Specs workbench page (/dev/frontend-specs).
 * Pure in-memory, zero persistence. Renders native HTML/CSS/JS living specs inside an
 * isolated iframe srcdoc sandbox with universal CSS variable theme switching and
 * bidirectional Design.md Generator integration.
 *
 * 前端规范与组件库工作台：纯内存零持久化；采用 iframe srcdoc 沙盒隔离渲染原生 HTML/CSS/JS 活体范例，
 * 支持通用 CSS 变量毫秒级换肤、与 Design.md Generator 双向联动及 Copy for AI。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import {
  ChevronDown,
  ChevronUp,
  Copy,
  FileCode2,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import {
  FRONTEND_SPECS,
  SPEC_CATEGORIES,
  type FrontendSpecItem,
  type SpecCategory,
} from "../../data/frontendSpecs";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import type { FrontendSpecsRouteState } from "../../types/designTokens";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import {
  BUILTIN_STYLE_PRESETS,
  designSpecToCssVars,
} from "../../utils/designTokens";
import { useFrontendSpecsTranslation } from "./i18n";
import {
  buildSandboxSrcdoc,
  filterFrontendSpecs,
  formatCopyForAi,
  formatDesignMdSnippet,
} from "./sandbox";
import "./frontend-specs.css";

type CodeTab = "html" | "css" | "js" | "vars" | "spec";

const CUSTOM_THEME_ID = "__design_md_custom__";

export default function FrontendSpecsPage() {
  const copy = useCatalogTranslation();
  const { isZh, t } = useFrontendSpecsTranslation();
  const { resolvedTheme } = useTheme();
  const location = useLocation();
  const routeState = (location.state ?? null) as FrontendSpecsRouteState | null;

  // Strictly pure in-memory session state (zero localStorage / sessionStorage / IndexedDB)
  const customSpec = routeState?.designSpec ?? null;
  const customSourceTitle =
    routeState?.sourceTitle ?? routeState?.designSpec?.name ?? "";
  const [themeSelection, setThemeSelection] = useState<{
    locationKey: string;
    themeId: string;
  } | null>(null);
  const selectedThemeId =
    themeSelection && themeSelection.locationKey === location.key
      ? themeSelection.themeId
      : customSpec
        ? CUSTOM_THEME_ID
        : BUILTIN_STYLE_PRESETS[0].id;
  const setSelectedThemeId = (themeId: string) =>
    setThemeSelection({ locationKey: location.key, themeId });
  const [category, setCategory] = useState<"all" | SpecCategory>("all");
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState<string>(FRONTEND_SPECS[0].id);
  const [viewport, setViewport] = useState<"desktop" | "mobile">("desktop");
  const [demoSeed, setDemoSeed] = useState(0);
  const [codeTab, setCodeTab] = useState<CodeTab>("html");
  const [includeCssVars, setIncludeCssVars] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [inspectorCollapsed, setInspectorCollapsed] = useState(false);

  const codeViewerRef = useRef<HTMLDivElement | null>(null);

  const filteredItems = useMemo(
    () => filterFrontendSpecs(FRONTEND_SPECS, category, search),
    [category, search],
  );

  const activeItem: FrontendSpecItem = useMemo(() => {
    return (
      filteredItems.find((item) => item.id === activeId) ??
      filteredItems[0] ??
      FRONTEND_SPECS[0]
    );
  }, [filteredItems, activeId]);

  // If switching to a pure-CSS item while JS tab is open, switch back to HTML
  const effectiveCodeTab: CodeTab =
    codeTab === "js" && !activeItem.files.js ? "html" : codeTab;

  // Reset code viewer scroll position on tab or item change (0px jitter guarantee)
  useEffect(() => {
    if (codeViewerRef.current) {
      codeViewerRef.current.scrollTop = 0;
      codeViewerRef.current.scrollLeft = 0;
    }
  }, [effectiveCodeTab, activeItem.id]);

  const activeTheme = useMemo(() => {
    if (selectedThemeId === CUSTOM_THEME_ID && customSpec) {
      return {
        id: CUSTOM_THEME_ID,
        name: `${t("themeCustomPrefix")}: ${customSourceTitle || customSpec.name}`,
        spec: customSpec,
      };
    }
    const preset =
      BUILTIN_STYLE_PRESETS.find((item) => item.id === selectedThemeId) ??
      BUILTIN_STYLE_PRESETS[0];
    return {
      id: preset.id,
      name: isZh ? preset.nameZh : preset.name,
      spec: preset.spec,
    };
  }, [selectedThemeId, customSpec, customSourceTitle, isZh, t]);

  const activeCssVars = useMemo(
    () => designSpecToCssVars(activeTheme.spec),
    [activeTheme.spec],
  );

  const sandboxSrcdoc = useMemo(
    () => buildSandboxSrcdoc(activeItem, activeCssVars),
    [activeItem, activeCssVars],
  );

  const groupedCatalog = useMemo(() => {
    return SPEC_CATEGORIES.map((cat) => ({
      ...cat,
      items: filteredItems.filter((item) => item.category === cat.id),
    })).filter((group) => group.items.length > 0);
  }, [filteredItems]);

  const activeCodeContent = useMemo(() => {
    switch (effectiveCodeTab) {
      case "html":
        return activeItem.files.html.trim();
      case "css":
        return activeItem.files.css.trim();
      case "js":
        return (activeItem.files.js ?? "").trim();
      case "vars":
        return activeCssVars;
      case "spec":
        return formatDesignMdSnippet(activeItem);
    }
  }, [effectiveCodeTab, activeItem, activeCssVars]);

  async function handleCopyCode() {
    let payload = activeCodeContent;
    if (includeCssVars && effectiveCodeTab === "css") {
      payload = `${activeCssVars}\n\n${activeCodeContent}`;
    } else if (includeCssVars && effectiveCodeTab === "html") {
      payload = `<style>\n${activeCssVars}\n</style>\n\n${activeCodeContent}`;
    }
    const ok = await copyTextToClipboard(payload);
    if (ok) toast.success(t("copiedCode"));
    else toast.error(t("copyFailed"));
  }

  async function handleCopyDesignMd() {
    const snippet = formatDesignMdSnippet(activeItem);
    const ok = await copyTextToClipboard(snippet);
    if (ok) toast.success(t("copiedDesignMd"));
    else toast.error(t("copyFailed"));
  }

  async function handleCopyForAi() {
    const prompt = formatCopyForAi(activeItem, activeCssVars, activeTheme.name);
    const ok = await copyTextToClipboard(prompt);
    if (ok) toast.success(t("copiedForAi"));
    else toast.error(t("copyFailed"));
  }

  const builtinPresets = BUILTIN_STYLE_PRESETS.filter(
    (p) => p.source === "builtin",
  );
  const designMdPresets = BUILTIN_STYLE_PRESETS.filter(
    (p) => p.source === "design-md",
  );

  return (
    <ToolPageLayout
      title={copy.tool("frontend-specs", "name")}
      description={copy.tool("frontend-specs", "description")}
      className="fs-page"
    >
      <Toaster position="bottom-right" theme={resolvedTheme} richColors />

      {/* Top single-row compact toolbar (DESIGN.md Content-First) */}
      <div className="fs-toolbar">
        <div className="fs-toolbar-left">
          <button
            type="button"
            className="fs-icon-toggle"
            aria-expanded={!sidebarCollapsed}
            aria-controls="fs-sidebar"
            title={sidebarCollapsed ? t("expandSidebar") : t("collapseSidebar")}
            aria-label={
              sidebarCollapsed ? t("expandSidebar") : t("collapseSidebar")
            }
            onClick={() => setSidebarCollapsed((prev) => !prev)}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen size={15} aria-hidden="true" />
            ) : (
              <PanelLeftClose size={15} aria-hidden="true" />
            )}
          </button>

          <div
            className="fs-segmented"
            role="group"
            aria-label={t("catalogAria")}
          >
            <button
              type="button"
              className="fs-seg-btn"
              aria-pressed={category === "all"}
              onClick={() => setCategory("all")}
            >
              {t("all")}
            </button>
            {SPEC_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className="fs-seg-btn"
                aria-pressed={category === cat.id}
                onClick={() => setCategory(cat.id)}
              >
                {isZh ? cat.labelZh : cat.labelEn}
              </button>
            ))}
          </div>

          <div className="fs-search-wrap">
            <Search size={14} className="fs-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="fs-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchAria")}
            />
          </div>
        </div>

        <div className="fs-toolbar-right">
          {customSpec && selectedThemeId === CUSTOM_THEME_ID && (
            <span className="fs-custom-badge">
              <span>
                {t("themeCustomPrefix")}: {customSourceTitle || customSpec.name}
              </span>
              <button
                type="button"
                title={t("clearCustomTheme")}
                aria-label={t("clearCustomTheme")}
                onClick={() => {
                  setSelectedThemeId(BUILTIN_STYLE_PRESETS[0].id);
                }}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </span>
          )}

          <div className="fs-theme-select-wrap">
            <select
              className="fs-theme-select"
              aria-label={t("themeLabel")}
              value={selectedThemeId}
              onChange={(e) => setSelectedThemeId(e.target.value)}
            >
              {customSpec && (
                <option value={CUSTOM_THEME_ID}>
                  ★ {t("themeCustomPrefix")}:{" "}
                  {customSourceTitle || customSpec.name}
                </option>
              )}
              <optgroup label={t("themeBuiltinGroup")}>
                {builtinPresets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {isZh ? preset.nameZh : preset.name}
                  </option>
                ))}
              </optgroup>
              <optgroup label={t("themeDesignMdGroup")}>
                {designMdPresets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {isZh ? preset.nameZh : preset.name}
                  </option>
                ))}
              </optgroup>
            </select>
          </div>

          <div
            className="fs-segmented"
            role="group"
            aria-label={t("viewportAria")}
          >
            <button
              type="button"
              className="fs-seg-btn"
              aria-pressed={viewport === "desktop"}
              onClick={() => setViewport("desktop")}
            >
              <Monitor size={13} aria-hidden="true" />
              &nbsp;{t("viewportDesktop")}
            </button>
            <button
              type="button"
              className="fs-seg-btn"
              aria-pressed={viewport === "mobile"}
              onClick={() => setViewport("mobile")}
            >
              <Smartphone size={13} aria-hidden="true" />
              &nbsp;{t("viewportMobile")}
            </button>
          </div>

          <ToolHelpButton toolId="frontend-specs" />
        </div>
      </div>

      {/* Main two-column workbench */}
      <div
        className={`fs-workbench${sidebarCollapsed ? " is-sidebar-collapsed" : ""}`}
      >
        {/* Left fixed-width catalog */}
        <aside
          id="fs-sidebar"
          className="fs-sidebar"
          aria-label={t("catalogAria")}
          hidden={sidebarCollapsed}
        >
          <div className="fs-sidebar-head">
            <span>{t("countSummary", { count: filteredItems.length })}</span>
            <button
              type="button"
              className="fs-sidebar-close"
              title={t("collapseSidebar")}
              aria-label={t("collapseSidebar")}
              onClick={() => setSidebarCollapsed(true)}
            >
              <PanelLeftClose size={14} aria-hidden="true" />
            </button>
          </div>

          <div className="fs-catalog-scroll">
            {groupedCatalog.length === 0 ? (
              <div className="fs-empty-catalog">
                <p>{t("emptyCatalog")}</p>
                <button
                  type="button"
                  className="fs-btn"
                  onClick={() => {
                    setCategory("all");
                    setSearch("");
                  }}
                >
                  {t("resetFilters")}
                </button>
              </div>
            ) : (
              groupedCatalog.map((group) => (
                <div key={group.id} className="fs-cat-group">
                  <div className="fs-cat-title">
                    {isZh ? group.labelZh : group.labelEn}
                  </div>
                  {group.items.map((item) => {
                    const isCurrent = item.id === activeItem.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        className="fs-nav-item"
                        aria-current={isCurrent ? "true" : undefined}
                        onClick={() => setActiveId(item.id)}
                      >
                        <span className="fs-nav-top">
                          <span className="fs-nav-term">{item.term}</span>
                          <span className="fs-nav-pill">
                            {item.files.js ? t("vanillaJs") : t("pureCss")}
                          </span>
                        </span>
                        <span className="fs-nav-sub">{item.title}</span>
                      </button>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </aside>

        {/* Right live workspace (Preview-First) */}
        <section
          className={`fs-workspace${inspectorCollapsed ? " is-inspector-collapsed" : ""}`}
          aria-label={activeItem.term}
        >
          {/* 1. Compact Stage Header */}
          <div className="fs-stage-header">
            <div className="fs-stage-title-group">
              <div className="fs-meta-heading">
                <span className="fs-meta-term">{activeItem.term}</span>
                <span className="fs-meta-title">{activeItem.title}</span>
                {activeItem.browserSupport && (
                  <span className="fs-badge">{activeItem.browserSupport}</span>
                )}
              </div>
              <p className="fs-meta-summary">
                {isZh ? activeItem.summary : activeItem.summaryEn}
              </p>
            </div>
            <div className="fs-stage-actions">
              <span className="fs-theme-pill">{activeTheme.name}</span>
              <button
                type="button"
                className="fs-btn"
                onClick={() => setDemoSeed((s) => s + 1)}
              >
                <RotateCcw size={13} aria-hidden="true" />
                {t("resetDemo")}
              </button>
            </div>
          </div>

          {/* 2. Dominant Live Sandbox Stage */}
          <div className="fs-sandbox-stage">
            <iframe
              key={`${activeItem.id}-${selectedThemeId}-${demoSeed}`}
              title={`${activeItem.term} Sandbox`}
              className={`fs-iframe${viewport === "mobile" ? " is-mobile" : ""}`}
              sandbox="allow-scripts"
              srcDoc={sandboxSrcdoc}
            />
          </div>

          {/* 3. Secondary Collapsible Fixed-Height Code & Spec Inspector */}
          <div className="fs-code-section">
            <div className="fs-code-bar">
              <div
                className="fs-code-tabs"
                role="tablist"
                aria-label={t("codeTabsAria")}
              >
                <button
                  type="button"
                  role="tab"
                  className="fs-code-tab"
                  aria-selected={
                    !inspectorCollapsed && effectiveCodeTab === "html"
                  }
                  onClick={() => {
                    setCodeTab("html");
                    setInspectorCollapsed(false);
                  }}
                >
                  {t("tabHtml")}
                </button>
                <button
                  type="button"
                  role="tab"
                  className="fs-code-tab"
                  aria-selected={
                    !inspectorCollapsed && effectiveCodeTab === "css"
                  }
                  onClick={() => {
                    setCodeTab("css");
                    setInspectorCollapsed(false);
                  }}
                >
                  {t("tabCss")}
                </button>
                {activeItem.files.js && (
                  <button
                    type="button"
                    role="tab"
                    className="fs-code-tab"
                    aria-selected={
                      !inspectorCollapsed && effectiveCodeTab === "js"
                    }
                    onClick={() => {
                      setCodeTab("js");
                      setInspectorCollapsed(false);
                    }}
                  >
                    {t("tabJs")}
                  </button>
                )}
                <button
                  type="button"
                  role="tab"
                  className="fs-code-tab"
                  aria-selected={
                    !inspectorCollapsed && effectiveCodeTab === "vars"
                  }
                  onClick={() => {
                    setCodeTab("vars");
                    setInspectorCollapsed(false);
                  }}
                >
                  {t("tabVars")}
                </button>
                <button
                  type="button"
                  role="tab"
                  className="fs-code-tab"
                  aria-selected={
                    !inspectorCollapsed && effectiveCodeTab === "spec"
                  }
                  onClick={() => {
                    setCodeTab("spec");
                    setInspectorCollapsed(false);
                  }}
                >
                  {t("tabSpec")}
                </button>
              </div>

              <div className="fs-code-actions">
                {!inspectorCollapsed &&
                  (effectiveCodeTab === "html" ||
                    effectiveCodeTab === "css") && (
                    <label className="fs-check-inline">
                      <input
                        type="checkbox"
                        checked={includeCssVars}
                        onChange={(e) => setIncludeCssVars(e.target.checked)}
                      />
                      <span>{t("includeVars")}</span>
                    </label>
                  )}
                <button
                  type="button"
                  className="fs-btn"
                  onClick={() => void handleCopyCode()}
                >
                  <Copy size={13} aria-hidden="true" />
                  {t("copyCode")}
                </button>
                <button
                  type="button"
                  className="fs-btn"
                  onClick={() => void handleCopyDesignMd()}
                >
                  <FileCode2 size={13} aria-hidden="true" />
                  {t("copyDesignMd")}
                </button>
                <button
                  type="button"
                  className="fs-btn fs-btn--primary"
                  onClick={() => void handleCopyForAi()}
                >
                  <Sparkles size={13} aria-hidden="true" />
                  {t("copyForAi")}
                </button>
                <button
                  type="button"
                  className="fs-btn fs-btn--icon"
                  aria-expanded={!inspectorCollapsed}
                  title={
                    inspectorCollapsed
                      ? t("expandInspector")
                      : t("collapseInspector")
                  }
                  aria-label={
                    inspectorCollapsed
                      ? t("expandInspector")
                      : t("collapseInspector")
                  }
                  onClick={() => setInspectorCollapsed((prev) => !prev)}
                >
                  {inspectorCollapsed ? (
                    <ChevronUp size={14} aria-hidden="true" />
                  ) : (
                    <ChevronDown size={14} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {!inspectorCollapsed && (
              <div
                ref={codeViewerRef}
                className="fs-inspector-body"
                tabIndex={0}
                aria-label={effectiveCodeTab.toUpperCase()}
              >
                {effectiveCodeTab === "spec" ? (
                  <div className="fs-spec-grid">
                    <div className="fs-spec-col">
                      <h4>{t("specStates")}</h4>
                      <ul>
                        {(activeItem.specs.states ?? []).map((entry, idx) => (
                          <li key={idx}>{entry}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="fs-spec-col">
                      <h4>{t("specA11y")}</h4>
                      <ul>
                        {(activeItem.specs.accessibility ?? []).map(
                          (entry, idx) => (
                            <li key={idx}>{entry}</li>
                          ),
                        )}
                      </ul>
                    </div>
                    <div className="fs-spec-col is-anti">
                      <h4>{t("specAntiPatterns")}</h4>
                      <ul>
                        {(activeItem.specs.antiPatterns ?? []).map(
                          (entry, idx) => (
                            <li key={idx}>{entry}</li>
                          ),
                        )}
                      </ul>
                    </div>
                  </div>
                ) : (
                  <pre className="fs-code-pre">
                    <code>{activeCodeContent}</code>
                  </pre>
                )}
              </div>
            )}
          </div>
        </section>
      </div>
    </ToolPageLayout>
  );
}
