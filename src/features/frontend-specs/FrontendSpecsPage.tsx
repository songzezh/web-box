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
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  ArrowUpRight,
  ChevronRight,
  Code2,
  Columns2,
  Copy,
  FileCode2,
  Maximize2,
  Minimize2,
  Monitor,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Tablet,
  X,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import { Modal } from "../resource/components/Modal";
import {
  FRONTEND_SPECS,
  SPEC_CATEGORIES,
  SPEC_PLATFORMS,
  SPEC_SUBGROUPS,
  type FrontendSpecItem,
  type SpecCategory,
  type SpecPlatform,
  type SpecSubgroup,
} from "../../data/frontendSpecs";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import type {
  DesignMdFrontendSpecSendState,
  FrontendSpecsRouteState,
} from "../../types/designTokens";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import {
  BUILTIN_STYLE_PRESETS,
  designSpecToCssVars,
  resolveUniversalTokens,
} from "../../utils/designTokens";
import { useFrontendSpecsTranslation } from "./i18n";
import {
  SANDBOX_TOKEN_MESSAGE_TYPE,
  buildSandboxSrcdoc,
  filterFrontendSpecs,
  formatCopyForAi,
  formatDesignMdSnippet,
} from "./sandbox";
import {
  applyQuickTokenOverrides,
  evaluateUniversalTokenContrast,
  hasQuickOverrides,
  parsePxNumber,
  type QuickTokenOverrides,
} from "./tokenAudit";
import "./frontend-specs.css";

type CodeTab = "html" | "css" | "js" | "vars" | "spec";

const CUSTOM_THEME_ID = "__design_md_custom__";

export default function FrontendSpecsPage() {
  const copy = useCatalogTranslation();
  const { isZh, t } = useFrontendSpecsTranslation();
  const { resolvedTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();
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
  const [tokenOverrides, setTokenOverrides] = useState<QuickTokenOverrides>({});
  const [auditOpen, setAuditOpen] = useState(false);
  const [compareMode, setCompareMode] = useState(false);
  const [compareThemeId, setCompareThemeId] = useState<string>(
    BUILTIN_STYLE_PRESETS[1]?.id ?? BUILTIN_STYLE_PRESETS[0].id,
  );
  const auditRef = useRef<HTMLDivElement | null>(null);
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const compareIframeRef = useRef<HTMLIFrameElement | null>(null);

  const setSelectedThemeId = (themeId: string) => {
    setThemeSelection({ locationKey: location.key, themeId });
    setTokenOverrides({});
  };
  const [category, setCategory] = useState<"all" | SpecCategory>("all");
  const [platform, setPlatform] = useState<"all" | SpecPlatform>("all");
  const [search, setSearch] = useState("");
  const [activeId, setActiveId] = useState<string>(FRONTEND_SPECS[0].id);
  const [openCategoryId, setOpenCategoryId] = useState<SpecCategory | null>(
    FRONTEND_SPECS[0].category,
  );
  const [openSubgroupId, setOpenSubgroupId] = useState<SpecSubgroup | null>(
    FRONTEND_SPECS[0].subgroup,
  );
  const [viewport, setViewport] = useState<"desktop" | "tablet" | "mobile">(
    "desktop",
  );
  const [demoSeed, setDemoSeed] = useState(0);
  const [codeTab, setCodeTab] = useState<CodeTab>("html");
  const [includeCssVars, setIncludeCssVars] = useState(true);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const workspaceRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onFullscreenChange = () => {
      const nativeActive =
        document.fullscreenElement !== null &&
        document.fullscreenElement === workspaceRef.current;
      if (!nativeActive) {
        setIsFullscreen((prev) => (prev ? false : prev));
      }
    };
    document.addEventListener("fullscreenchange", onFullscreenChange);
    return () =>
      document.removeEventListener("fullscreenchange", onFullscreenChange);
  }, []);

  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !inspectorOpen) {
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isFullscreen, inspectorOpen]);

  async function toggleFullscreen() {
    if (isFullscreen) {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Graceful fallback to CSS fullscreen exit
        }
      }
      setIsFullscreen(false);
      return;
    }

    setIsFullscreen(true);
    const el = workspaceRef.current;
    if (el && typeof el.requestFullscreen === "function") {
      try {
        await el.requestFullscreen();
      } catch {
        // Fallback: CSS .is-fullscreen overlay remains active
      }
    }
  }

  useEffect(() => {
    if (!auditOpen) return;
    const onPointerDown = (event: MouseEvent) => {
      if (
        auditRef.current &&
        !auditRef.current.contains(event.target as Node)
      ) {
        setAuditOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setAuditOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, [auditOpen]);

  const filteredItems = useMemo(
    () => filterFrontendSpecs(FRONTEND_SPECS, category, search, platform),
    [category, search, platform],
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

  const baseTheme = useMemo(() => {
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

  const overridesActive = hasQuickOverrides(tokenOverrides);

  const activeTheme = useMemo(
    () => ({
      id: baseTheme.id,
      name: overridesActive
        ? `${baseTheme.name} (${t("tweakModified")})`
        : baseTheme.name,
      spec: applyQuickTokenOverrides(baseTheme.spec, tokenOverrides),
    }),
    [baseTheme, overridesActive, t, tokenOverrides],
  );

  const resolvedTokens = useMemo(
    () => resolveUniversalTokens(activeTheme.spec),
    [activeTheme.spec],
  );

  const contrastSummary = useMemo(
    () => evaluateUniversalTokenContrast(resolvedTokens),
    [resolvedTokens],
  );

  const activeCssVars = useMemo(
    () => designSpecToCssVars(activeTheme.spec),
    [activeTheme.spec],
  );

  const compareTheme = useMemo(() => {
    if (compareThemeId === CUSTOM_THEME_ID && customSpec) {
      return {
        id: CUSTOM_THEME_ID,
        name: `${t("themeCustomPrefix")}: ${customSourceTitle || customSpec.name}`,
        spec: customSpec,
      };
    }
    const preset =
      BUILTIN_STYLE_PRESETS.find((item) => item.id === compareThemeId) ??
      BUILTIN_STYLE_PRESETS[1] ??
      BUILTIN_STYLE_PRESETS[0];
    return {
      id: preset.id,
      name: isZh ? preset.nameZh : preset.name,
      spec: preset.spec,
    };
  }, [compareThemeId, customSpec, customSourceTitle, isZh, t]);

  const compareContrastSummary = useMemo(
    () =>
      evaluateUniversalTokenContrast(resolveUniversalTokens(compareTheme.spec)),
    [compareTheme.spec],
  );

  const compareCssVars = useMemo(
    () => designSpecToCssVars(compareTheme.spec),
    [compareTheme.spec],
  );

  const isMobileOnlySpec =
    activeItem.platforms.length === 1 && activeItem.platforms[0] === "mobile";
  const isScenarioSpec = activeItem.category === "scenario";
  const showPhoneMockup = viewport === "mobile";
  const showTabletFrame = viewport === "tablet";

  const scenarioItems = useMemo(
    () => FRONTEND_SPECS.filter((item) => item.category === "scenario"),
    [],
  );

  // Zero-flicker state-preserving hot theme swap:
  // Snapshot initial CSS vars only when the iframe itself must mount/remount
  // (item, viewport, compareMode, or manual Reset Demo). Theme & tweak changes hot-inject via postMessage.
  const iframeMountKey = `${activeItem.id}|${viewport}|${compareMode ? "ab" : "1"}|${demoSeed}`;
  const [srcdocSnapshot, setSrcdocSnapshot] = useState<{
    mountKey: string;
    cssVars: string;
    compareCssVars: string;
  }>(() => ({
    mountKey: iframeMountKey,
    cssVars: activeCssVars,
    compareCssVars,
  }));

  if (srcdocSnapshot.mountKey !== iframeMountKey) {
    setSrcdocSnapshot({
      mountKey: iframeMountKey,
      cssVars: activeCssVars,
      compareCssVars,
    });
  }

  const sandboxSrcdoc = useMemo(
    () =>
      buildSandboxSrcdoc(activeItem, srcdocSnapshot.cssVars, {
        isMobileFrame: !compareMode && showPhoneMockup,
        isMobileOnly: isMobileOnlySpec,
        isFullPage: isScenarioSpec,
      }),
    [
      activeItem,
      srcdocSnapshot.cssVars,
      compareMode,
      showPhoneMockup,
      isMobileOnlySpec,
      isScenarioSpec,
    ],
  );

  const compareSandboxSrcdoc = useMemo(
    () =>
      buildSandboxSrcdoc(activeItem, srcdocSnapshot.compareCssVars, {
        isMobileFrame: false,
        isMobileOnly: isMobileOnlySpec,
        isFullPage: isScenarioSpec,
      }),
    [
      activeItem,
      srcdocSnapshot.compareCssVars,
      isMobileOnlySpec,
      isScenarioSpec,
    ],
  );

  useEffect(() => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      { type: SANDBOX_TOKEN_MESSAGE_TYPE, cssVars: activeCssVars },
      "*",
    );
  }, [activeCssVars]);

  useEffect(() => {
    if (!compareMode) return;
    const win = compareIframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      { type: SANDBOX_TOKEN_MESSAGE_TYPE, cssVars: compareCssVars },
      "*",
    );
  }, [compareMode, compareCssVars]);

  function handleIframeLoad() {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      { type: SANDBOX_TOKEN_MESSAGE_TYPE, cssVars: activeCssVars },
      "*",
    );
  }

  function handleCompareIframeLoad() {
    const win = compareIframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      { type: SANDBOX_TOKEN_MESSAGE_TYPE, cssVars: compareCssVars },
      "*",
    );
  }

  function handleToggleCompare() {
    setCompareMode((prev) => {
      const next = !prev;
      if (next && compareThemeId === selectedThemeId) {
        const isDarkA = activeTheme.spec.colorScheme === "dark";
        const fallbackB =
          BUILTIN_STYLE_PRESETS.find((p) =>
            isDarkA ? p.colorScheme === "light" : p.colorScheme === "dark",
          )?.id ?? BUILTIN_STYLE_PRESETS[0].id;
        setCompareThemeId(fallbackB);
      }
      return next;
    });
  }

  function handleSwapCompareThemes() {
    const prevA = selectedThemeId;
    const prevB = compareThemeId;
    setSelectedThemeId(prevB);
    setCompareThemeId(prevA);
  }

  const catalogTree = useMemo(() => {
    return SPEC_CATEGORIES.map((cat) => {
      const subgroups = SPEC_SUBGROUPS.filter((sg) => sg.category === cat.id)
        .map((sg) => ({
          ...sg,
          items: filteredItems.filter((item) => item.subgroup === sg.id),
        }))
        .filter((sg) => sg.items.length > 0);
      const total = subgroups.reduce((sum, sg) => sum + sg.items.length, 0);
      return {
        ...cat,
        subgroups,
        total,
      };
    }).filter((cat) => cat.total > 0);
  }, [filteredItems]);

  const isSearching = search.trim().length > 0;

  function handleSelectCategoryFilter(nextCat: "all" | SpecCategory) {
    setCategory(nextCat);
    const nextFiltered = filterFrontendSpecs(
      FRONTEND_SPECS,
      nextCat,
      search,
      platform,
    );
    if (nextFiltered.length > 0) {
      setOpenCategoryId(nextFiltered[0].category);
      setOpenSubgroupId(nextFiltered[0].subgroup);
    }
  }

  function handleSelectPlatformFilter(nextPlat: "all" | SpecPlatform) {
    setPlatform(nextPlat);
    const nextFiltered = filterFrontendSpecs(
      FRONTEND_SPECS,
      category,
      search,
      nextPlat,
    );
    if (nextFiltered.length > 0) {
      setOpenCategoryId(nextFiltered[0].category);
      setOpenSubgroupId(nextFiltered[0].subgroup);
    }
  }

  function toggleCategoryNode(
    catId: SpecCategory,
    firstSubgroupId?: SpecSubgroup,
  ) {
    if (openCategoryId === catId) {
      setOpenCategoryId(null);
      return;
    }
    setOpenCategoryId(catId);
    if (firstSubgroupId) {
      setOpenSubgroupId(firstSubgroupId);
    }
  }

  function toggleSubgroupNode(subgroupId: SpecSubgroup) {
    setOpenSubgroupId((prev) => (prev === subgroupId ? null : subgroupId));
  }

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

  function handleSendToDesignMd() {
    const state: DesignMdFrontendSpecSendState = {
      source: "frontend-specs-send",
      specTerm: activeItem.term,
      specTitle: activeItem.title,
      category: activeItem.category,
      summaryRule: isZh ? activeItem.summary : activeItem.summaryEn,
      antiPatterns: activeItem.specs.antiPatterns ?? [],
      snippetMarkdown: formatDesignMdSnippet(activeItem),
    };
    setInspectorOpen(false);
    navigate("/design/design-md", { state });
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
              onClick={() => handleSelectCategoryFilter("all")}
            >
              {t("all")}
            </button>
            {SPEC_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className="fs-seg-btn"
                aria-pressed={category === cat.id}
                onClick={() => handleSelectCategoryFilter(cat.id)}
              >
                {isZh ? cat.labelZh : cat.labelEn}
              </button>
            ))}
          </div>

          <div
            className="fs-segmented"
            role="group"
            aria-label={t("platformAria")}
          >
            <button
              type="button"
              className="fs-seg-btn"
              aria-pressed={platform === "all"}
              onClick={() => handleSelectPlatformFilter("all")}
            >
              {t("allPlatforms")}
            </button>
            {SPEC_PLATFORMS.map((plat) => (
              <button
                key={plat.id}
                type="button"
                className="fs-seg-btn"
                aria-pressed={platform === plat.id}
                onClick={() => handleSelectPlatformFilter(plat.id)}
              >
                {isZh ? plat.labelZh : plat.labelEn}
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

          <div className="fs-catalog-scroll" role="tree">
            {catalogTree.length === 0 ? (
              <div className="fs-empty-catalog">
                <p>{t("emptyCatalog")}</p>
                <button
                  type="button"
                  className="fs-btn"
                  onClick={() => {
                    setCategory("all");
                    setPlatform("all");
                    setSearch("");
                    setOpenCategoryId(FRONTEND_SPECS[0].category);
                    setOpenSubgroupId(FRONTEND_SPECS[0].subgroup);
                  }}
                >
                  {t("resetFilters")}
                </button>
              </div>
            ) : (
              catalogTree.map((catNode) => {
                const catExpanded =
                  isSearching || openCategoryId === catNode.id;
                return (
                  <div
                    key={catNode.id}
                    className="fs-tree-cat"
                    role="treeitem"
                    aria-expanded={catExpanded}
                  >
                    <button
                      type="button"
                      className="fs-tree-toggle fs-tree-toggle--l1"
                      aria-expanded={catExpanded}
                      onClick={() =>
                        toggleCategoryNode(
                          catNode.id,
                          catNode.subgroups[0]?.id,
                        )
                      }
                    >
                      <ChevronRight
                        size={14}
                        className={`fs-tree-chevron${catExpanded ? " is-open" : ""}`}
                        aria-hidden="true"
                      />
                      <span className="fs-tree-label">
                        {isZh ? catNode.labelZh : catNode.labelEn}
                      </span>
                      <span className="fs-tree-count">{catNode.total}</span>
                    </button>

                    {catExpanded && (
                      <div className="fs-tree-children" role="group">
                        {catNode.subgroups.map((subNode) => {
                          const subExpanded =
                            isSearching || openSubgroupId === subNode.id;
                          return (
                            <div
                              key={subNode.id}
                              className="fs-tree-sub"
                              role="treeitem"
                              aria-expanded={subExpanded}
                            >
                              <button
                                type="button"
                                className="fs-tree-toggle fs-tree-toggle--l2"
                                aria-expanded={subExpanded}
                                onClick={() => toggleSubgroupNode(subNode.id)}
                              >
                                <ChevronRight
                                  size={13}
                                  className={`fs-tree-chevron${subExpanded ? " is-open" : ""}`}
                                  aria-hidden="true"
                                />
                                <span className="fs-tree-label">
                                  {isZh ? subNode.labelZh : subNode.labelEn}
                                </span>
                                <span className="fs-tree-count">
                                  {subNode.items.length}
                                </span>
                              </button>

                              {subExpanded && (
                                <div
                                  className="fs-tree-leaves"
                                  role="group"
                                >
                                  {subNode.items.map((item) => {
                                    const isCurrent =
                                      item.id === activeItem.id;
                                    return (
                                      <button
                                        key={item.id}
                                        type="button"
                                        className="fs-nav-item"
                                        aria-current={
                                          isCurrent ? "true" : undefined
                                        }
                                        onClick={() => {
                                          setActiveId(item.id);
                                          setOpenCategoryId(item.category);
                                          setOpenSubgroupId(item.subgroup);
                                          const onlyMobile =
                                            item.platforms.length === 1 &&
                                            item.platforms[0] === "mobile";
                                          setViewport(
                                            onlyMobile ? "mobile" : "desktop",
                                          );
                                        }}
                                      >
                                        <span className="fs-nav-top">
                                          <span className="fs-nav-term">
                                            {item.term}
                                          </span>
                                          <span className="fs-nav-pill">
                                            {item.files.js
                                              ? t("vanillaJs")
                                              : t("pureCss")}
                                          </span>
                                        </span>
                                        <span className="fs-nav-sub">
                                          {item.title}
                                        </span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Right live workspace (100% dedicated to live component rendering) */}
        <section
          ref={workspaceRef}
          className={`fs-workspace${isFullscreen ? " is-fullscreen" : ""}`}
          aria-label={activeItem.term}
        >
          {/* 1. Ultra-slim 36px-40px Stage Header (also serves as Fullscreen Floating Control Bar) */}
          <div className="fs-stage-header">
            <div
              className="fs-stage-title-group"
              title={isZh ? activeItem.summary : activeItem.summaryEn}
            >
              {isFullscreen && isScenarioSpec ? (
                <select
                  className="fs-theme-select fs-theme-select--stage fs-scenario-select"
                  aria-label={t("scenarioSwitcherAria")}
                  value={activeItem.id}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setActiveId(nextId);
                    setOpenCategoryId("scenario");
                    setOpenSubgroupId("system-scenarios");
                  }}
                >
                  {scenarioItems.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      {isZh ? sc.title : sc.term}
                    </option>
                  ))}
                </select>
              ) : (
                <>
                  <span className="fs-meta-term">{activeItem.term}</span>
                  <span className="fs-meta-title">{activeItem.title}</span>
                </>
              )}
              {activeItem.browserSupport && !isFullscreen && (
                <span className="fs-badge">{activeItem.browserSupport}</span>
              )}
            </div>
            <div className="fs-stage-actions">
              <select
                className="fs-theme-select fs-theme-select--stage"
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

              {/* Live WCAG 2.1 Contrast Pill & Quick Token Tweak Popover */}
              <div className="fs-audit-wrap" ref={auditRef}>
                <button
                  type="button"
                  className={`fs-audit-pill${contrastSummary.allPassAA ? " is-pass" : " is-warn"}${overridesActive ? " is-tweaked" : ""}`}
                  aria-expanded={auditOpen}
                  aria-haspopup="dialog"
                  title={t("auditToggleLabel")}
                  onClick={() => setAuditOpen((prev) => !prev)}
                >
                  {contrastSummary.allPassAA ? (
                    <ShieldCheck size={13} aria-hidden="true" />
                  ) : (
                    <ShieldAlert size={13} aria-hidden="true" />
                  )}
                  <span>
                    {contrastSummary.allPassAA
                      ? t("auditPassAll")
                      : t("auditWarnCount", {
                          count: contrastSummary.failCount,
                        })}
                  </span>
                  {overridesActive && (
                    <span className="fs-tweak-dot" aria-hidden="true" />
                  )}
                </button>

                {auditOpen && (
                  <div
                    className="fs-audit-popover"
                    role="dialog"
                    aria-label={t("auditToggleLabel")}
                  >
                    <div className="fs-audit-section-head">
                      <span>{t("auditTitle")}</span>
                      <span className="fs-audit-score">
                        {contrastSummary.passCount}/{contrastSummary.rows.length} AA
                      </span>
                    </div>

                    <div className="fs-audit-rows">
                      {contrastSummary.rows.map((row) => (
                        <div key={row.id} className="fs-audit-row">
                          <span
                            className="fs-audit-swatch"
                            style={{
                              background: row.bgHex,
                              color: row.fgHex,
                            }}
                            aria-hidden="true"
                          >
                            Aa
                          </span>
                          <span className="fs-audit-label">
                            {isZh ? row.labelZh : row.labelEn}
                          </span>
                          <span className="fs-audit-ratio">
                            {row.ratio.toFixed(1)}:1
                          </span>
                          <span
                            className={`fs-audit-badge${row.passAA ? " is-pass" : " is-fail"}`}
                          >
                            {row.level}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="fs-audit-divider" />

                    <div className="fs-audit-section-head">
                      <span>{t("tweakTitle")}</span>
                      {overridesActive && (
                        <button
                          type="button"
                          className="fs-audit-reset"
                          onClick={() => setTokenOverrides({})}
                        >
                          {t("tweakReset")}
                        </button>
                      )}
                    </div>

                    <div className="fs-tweak-grid">
                      <label className="fs-tweak-row">
                        <span className="fs-tweak-label">
                          {t("tweakPrimary")}
                        </span>
                        <span className="fs-tweak-control">
                          <input
                            type="color"
                            className="fs-tweak-color"
                            value={resolvedTokens.colorPrimary}
                            onChange={(e) =>
                              setTokenOverrides((prev) => ({
                                ...prev,
                                colorPrimary: e.target.value,
                              }))
                            }
                          />
                          <span className="fs-tweak-val">
                            {resolvedTokens.colorPrimary}
                          </span>
                        </span>
                      </label>

                      <label className="fs-tweak-row">
                        <span className="fs-tweak-label">
                          {t("tweakRadius")}
                        </span>
                        <span className="fs-tweak-control">
                          <input
                            type="range"
                            min={0}
                            max={16}
                            step={1}
                            className="fs-tweak-range"
                            value={
                              tokenOverrides.radiusMdPx ??
                              parsePxNumber(resolvedTokens.radiusMd, 8)
                            }
                            onChange={(e) =>
                              setTokenOverrides((prev) => ({
                                ...prev,
                                radiusMdPx: Number(e.target.value),
                              }))
                            }
                          />
                          <span className="fs-tweak-val">
                            {resolvedTokens.radiusMd}
                          </span>
                        </span>
                      </label>

                      <label className="fs-tweak-row">
                        <span className="fs-tweak-label">
                          {t("tweakFontSize")}
                        </span>
                        <span className="fs-tweak-control">
                          <input
                            type="range"
                            min={12}
                            max={18}
                            step={1}
                            className="fs-tweak-range"
                            value={
                              tokenOverrides.fontSizeBasePx ??
                              parsePxNumber(resolvedTokens.fontSizeBase, 14)
                            }
                            onChange={(e) =>
                              setTokenOverrides((prev) => ({
                                ...prev,
                                fontSizeBasePx: Number(e.target.value),
                              }))
                            }
                          />
                          <span className="fs-tweak-val">
                            {resolvedTokens.fontSizeBase}
                          </span>
                        </span>
                      </label>
                    </div>
                  </div>
                )}
              </div>

              <div
                className="fs-segmented fs-segmented--stage"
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
                  aria-pressed={viewport === "tablet"}
                  onClick={() => setViewport("tablet")}
                >
                  <Tablet size={13} aria-hidden="true" />
                  &nbsp;{t("viewportTablet")}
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

              <button
                type="button"
                className={`fs-btn${compareMode ? " is-active" : ""}`}
                aria-pressed={compareMode}
                title={t("compareToggleTitle")}
                onClick={handleToggleCompare}
              >
                <Columns2 size={13} aria-hidden="true" />
                {t("compareToggle")}
              </button>

              {!isFullscreen && (
                <button
                  type="button"
                  className="fs-btn"
                  aria-haspopup="dialog"
                  onClick={() => setInspectorOpen(true)}
                >
                  <Code2 size={13} aria-hidden="true" />
                  {t("openInspector")}
                </button>
              )}
              <button
                type="button"
                className="fs-btn"
                onClick={() => setDemoSeed((s) => s + 1)}
              >
                <RotateCcw size={13} aria-hidden="true" />
                {t("resetDemo")}
              </button>
              <button
                type="button"
                className="fs-btn"
                onClick={() => {
                  void toggleFullscreen();
                }}
                title={
                  isFullscreen ? t("exitFullscreen") : t("enterFullscreen")
                }
              >
                {isFullscreen ? (
                  <Minimize2 size={13} aria-hidden="true" />
                ) : (
                  <Maximize2 size={13} aria-hidden="true" />
                )}
                {isFullscreen ? t("exitFullscreen") : t("enterFullscreen")}
              </button>
            </div>
          </div>

          {/* 2. Edge-to-Edge Live Sandbox Stage (Single or A/B Side-by-Side Compare) */}
          <div
            className={`fs-sandbox-stage${compareMode ? " is-compare-stage" : showPhoneMockup ? " is-mobile-stage" : showTabletFrame ? " is-tablet-stage" : ""}`}
          >
            {compareMode ? (
              <div className="fs-compare-grid">
                {/* Pane A */}
                <div className="fs-compare-pane">
                  <div className="fs-compare-bar">
                    <span className="fs-compare-tag">A</span>
                    <span className="fs-compare-name">{activeTheme.name}</span>
                    <span
                      className={`fs-audit-badge${contrastSummary.allPassAA ? " is-pass" : " is-fail"}`}
                    >
                      {contrastSummary.allPassAA
                        ? t("auditPassAll")
                        : t("auditWarnCount", {
                            count: contrastSummary.failCount,
                          })}
                    </span>
                  </div>
                  <div
                    className={`fs-compare-body${showPhoneMockup ? " is-narrow-compare" : ""}`}
                  >
                    <iframe
                      ref={iframeRef}
                      key={`${iframeMountKey}:A`}
                      onLoad={handleIframeLoad}
                      title={`${activeItem.term} Theme A Sandbox`}
                      className={`fs-iframe fs-iframe--compare${showPhoneMockup ? " is-narrow-375" : ""}`}
                      sandbox="allow-scripts"
                      srcDoc={sandboxSrcdoc}
                    />
                  </div>
                </div>

                {/* Pane B */}
                <div className="fs-compare-pane">
                  <div className="fs-compare-bar">
                    <span className="fs-compare-tag is-b">B</span>
                    <select
                      className="fs-theme-select fs-theme-select--compare"
                      aria-label={t("compareThemeBLabel")}
                      value={compareThemeId}
                      onChange={(e) => setCompareThemeId(e.target.value)}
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
                    <span
                      className={`fs-audit-badge${compareContrastSummary.allPassAA ? " is-pass" : " is-fail"}`}
                    >
                      {compareContrastSummary.allPassAA
                        ? t("auditPassAll")
                        : t("auditWarnCount", {
                            count: compareContrastSummary.failCount,
                          })}
                    </span>
                    <button
                      type="button"
                      className="fs-compare-swap"
                      title={t("compareSwap")}
                      aria-label={t("compareSwap")}
                      onClick={handleSwapCompareThemes}
                    >
                      <ArrowLeftRight size={13} aria-hidden="true" />
                    </button>
                  </div>
                  <div
                    className={`fs-compare-body${showPhoneMockup ? " is-narrow-compare" : ""}`}
                  >
                    <iframe
                      ref={compareIframeRef}
                      key={`${iframeMountKey}:B`}
                      onLoad={handleCompareIframeLoad}
                      title={`${activeItem.term} Theme B Sandbox`}
                      className={`fs-iframe fs-iframe--compare${showPhoneMockup ? " is-narrow-375" : ""}`}
                      sandbox="allow-scripts"
                      srcDoc={compareSandboxSrcdoc}
                    />
                  </div>
                </div>
              </div>
            ) : showPhoneMockup ? (
              /* Adapted from Uiverse.io by Rodrypaladin */
              <div className="fs-viewport-stage-col">
                <div className="fs-phone-frame">
                  <div className="fs-phone-btn fs-phone-btn1" aria-hidden="true" />
                  <div className="fs-phone-btn fs-phone-btn2" aria-hidden="true" />
                  <div className="fs-phone-btn fs-phone-btn3" aria-hidden="true" />
                  <div className="fs-phone-btn fs-phone-btn4" aria-hidden="true" />
                  <div className="fs-phone-screen">
                    <iframe
                      ref={iframeRef}
                      key={iframeMountKey}
                      onLoad={handleIframeLoad}
                      title={`${activeItem.term} Mobile Sandbox`}
                      className="fs-iframe fs-iframe--in-phone"
                      sandbox="allow-scripts"
                      srcDoc={sandboxSrcdoc}
                    />
                  </div>
                  <div className="fs-phone-top" aria-hidden="true">
                    <div className="fs-phone-camera">
                      <div className="fs-phone-cam-int" />
                    </div>
                    <div className="fs-phone-speaker" />
                  </div>
                </div>
                <span className="fs-viewport-width-badge">375px</span>
              </div>
            ) : showTabletFrame ? (
              <div className="fs-tablet-frame">
                <div className="fs-tablet-bar">
                  <span className="fs-viewport-width-badge">768px</span>
                </div>
                <iframe
                  ref={iframeRef}
                  key={iframeMountKey}
                  onLoad={handleIframeLoad}
                  title={`${activeItem.term} Tablet Sandbox`}
                  className="fs-iframe fs-iframe--in-tablet"
                  sandbox="allow-scripts"
                  srcDoc={sandboxSrcdoc}
                />
              </div>
            ) : (
              <iframe
                ref={iframeRef}
                key={iframeMountKey}
                onLoad={handleIframeLoad}
                title={`${activeItem.term} Sandbox`}
                className="fs-iframe"
                sandbox="allow-scripts"
                srcDoc={sandboxSrcdoc}
              />
            )}
          </div>
        </section>
      </div>

      {/* Fixed-dimension zero-layout-shift Code & Spec Modal */}
      {inspectorOpen && (
        <Modal
          className="fs-inspector-modal"
          size="wide"
          fixedHeight
          scrollResetKey={`${activeItem.id}:${effectiveCodeTab}`}
          close={() => setInspectorOpen(false)}
          title={
            <span className="fs-modal-title">
              <span>{activeItem.term}</span>
              <span className="fs-modal-subtitle">{activeItem.title}</span>
            </span>
          }
          subHeader={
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
                  aria-selected={effectiveCodeTab === "html"}
                  onClick={() => setCodeTab("html")}
                >
                  {t("tabHtml")}
                </button>
                <button
                  type="button"
                  role="tab"
                  className="fs-code-tab"
                  aria-selected={effectiveCodeTab === "css"}
                  onClick={() => setCodeTab("css")}
                >
                  {t("tabCss")}
                </button>
                {activeItem.files.js && (
                  <button
                    type="button"
                    role="tab"
                    className="fs-code-tab"
                    aria-selected={effectiveCodeTab === "js"}
                    onClick={() => setCodeTab("js")}
                  >
                    {t("tabJs")}
                  </button>
                )}
                <button
                  type="button"
                  role="tab"
                  className="fs-code-tab"
                  aria-selected={effectiveCodeTab === "vars"}
                  onClick={() => setCodeTab("vars")}
                >
                  {t("tabVars")}
                </button>
                <button
                  type="button"
                  role="tab"
                  className="fs-code-tab"
                  aria-selected={effectiveCodeTab === "spec"}
                  onClick={() => setCodeTab("spec")}
                >
                  {t("tabSpec")}
                </button>
              </div>

              <div className="fs-code-actions">
                {(effectiveCodeTab === "html" ||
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
                  className="fs-btn"
                  onClick={handleSendToDesignMd}
                >
                  <ArrowUpRight size={13} aria-hidden="true" />
                  {t("sendToDesignMd")}
                </button>
                <button
                  type="button"
                  className="fs-btn fs-btn--primary"
                  onClick={() => void handleCopyForAi()}
                >
                  <Sparkles size={13} aria-hidden="true" />
                  {t("copyForAi")}
                </button>
              </div>
            </div>
          }
        >
          {effectiveCodeTab === "spec" ? (
            <div className="fs-modal-spec">
              <p className="fs-modal-summary">
                {isZh ? activeItem.summary : activeItem.summaryEn}
              </p>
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
                    {(activeItem.specs.antiPatterns ?? []).map((entry, idx) => (
                      <li key={idx}>{entry}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <pre className="fs-code-pre" tabIndex={0}>
              <code>{activeCodeContent}</code>
            </pre>
          )}
        </Modal>
      )}
    </ToolPageLayout>
  );
}
