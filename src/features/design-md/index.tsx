/**
 * @file Design.md Generator structured workbench (/design/design-md).
 * Strictly pure in-memory (zero localStorage writes). Combines 6 curated read-only
 * CJK/Google-Stitch presets, structured editing with Fork protection, isolated
 * Scoped Live UI Preview, WCAG 2.1 contrast auditing, bilingual (EN/ZH) deterministic
 * export, Japanese-to-English external Markdown import, and one-time read-only legacy
 * storage recovery.
 *
 * Design.md 生成工具结构化工作台：严格纯内存零写入持久化；集成 6 套只读 CJK 预设、
 * 结构化表单与 Fork 保护、局部作用域隔离实时 UI 预览、WCAG 对比度审计、中英双语确定性导出、
 * 外部 .md（含日文自动英译）导入及旧版 localStorage 存量只读恢复导出。
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArchiveRestore,
  Copy,
  CopyPlus,
  Download,
  Layers,
  Link2,
  Redo2,
  Sparkles,
  Trash2,
  Type,
  Undo2,
  Upload,
} from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import {
  DESIGN_MD_PRESETS,
  forkDesignSystemSpec,
} from "../../data/designMdPresets";
import { useTheme } from "../../hooks/useTheme";
import { isEditableKeyboardTarget, useUndoRedo } from "../../hooks/useUndoRedo";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import type {
  DesignMdExportLocale,
  DesignMdInboundRouteState,
  DesignSystemSpec,
} from "../../types/designMd";
import type { FrontendSpecsRouteState } from "../../types/designTokens";
import type { TypographyRouteState } from "../../types/typography";
import { copyTextToClipboard } from "../../utils/browser/clipboard";
import { downloadBlob } from "../../utils/browser/fileExport";
import {
  DESIGN_SPEC_URL_PARAM,
  applyPaletteColorsToSpec,
  buildDesignSpecShareUrl,
  decodeDesignSpecFromUrlParam,
  designSystemSpecToDesignSpec,
  designSystemSpecToPreviewColors,
  getDesignMdSessionSnapshot,
  legacyRecordToDesignSystemSpec,
  mergeFrontendSpecIntoDesignSpec,
  parseDesignSpecJsonImport,
  parseMarkdownToDesignSpec,
  serializeCopyForAi,
  serializeDesignSpecToJson,
  serializeDesignSpecToMarkdown,
  updateDesignMdSession,
  useDesignMdSession,
} from "../../utils/designMd";
import {
  DESIGN_MD_STORAGE_KEY,
  LEGACY_DEVELOPMENT_STORAGE_KEY,
} from "./config";
import { parseDesignMdLibrary } from "./domain";
import { extractLegacyDesignEntries } from "./migration";
import DesignSpecEditorPanel from "./components/DesignSpecEditorPanel";
import DesignSpecPreviewStage, {
  type PreviewStageTab,
} from "./components/DesignSpecPreviewStage";
import { useDesignMdTranslation } from "./i18n";
import "./design-md.css";

/**
 * Pure read-only probe for any legacy records left in localStorage from earlier versions
 * or Prompt & Skill. Never writes or mutates localStorage.
 */
function readLegacySpecsReadOnly(): DesignSystemSpec[] {
  if (typeof window === "undefined" || !window.localStorage) return [];
  const collected = new Map<string, DesignSystemSpec>();

  try {
    const rawV1 = window.localStorage.getItem(DESIGN_MD_STORAGE_KEY);
    if (rawV1) {
      const lib = parseDesignMdLibrary(JSON.parse(rawV1));
      const deleted = new Set(lib.deletedIds);
      for (const rec of lib.records) {
        if (!deleted.has(rec.id)) {
          collected.set(rec.id, legacyRecordToDesignSystemSpec(rec));
        }
      }
    }
  } catch {
    // Ignore corrupt legacy data
  }

  try {
    const rawPromptDev = window.localStorage.getItem(
      LEGACY_DEVELOPMENT_STORAGE_KEY,
    );
    if (rawPromptDev) {
      const parsed = JSON.parse(rawPromptDev) as unknown;
      const arr = Array.isArray(parsed)
        ? parsed
        : parsed &&
            typeof parsed === "object" &&
            Array.isArray((parsed as { prompts?: unknown[] }).prompts)
          ? (parsed as { prompts: unknown[] }).prompts
          : [];
      const { legacyDesignRecords } = extractLegacyDesignEntries(arr);
      for (const rec of legacyDesignRecords) {
        if (!collected.has(rec.id)) {
          collected.set(rec.id, legacyRecordToDesignSystemSpec(rec));
        }
      }
    }
  } catch {
    // Ignore corrupt legacy data
  }

  return [...collected.values()];
}

export default function DesignMdGenerator() {
  const copy = useCatalogTranslation();
  const { zh, label } = useDesignMdTranslation();
  const { resolvedTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  // Strictly pure in-memory SPA session state (survives route jumps to Typography / Frontend Specs)
  const session = useDesignMdSession();
  const {
    customSpecs,
    activeSpecId,
    exportLocaleOverride,
    legacyCount,
    legacyBannerDismissed,
  } = session;
  const [activeTab, setActiveTab] = useState<PreviewStageTab>("preview");
  const exportLocale: DesignMdExportLocale =
    exportLocaleOverride ?? (zh ? "zh" : "en");
  const history = useUndoRedo<DesignSystemSpec[]>({ maxHistory: 30 });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const consumedLocationKey = useRef<string | null>(null);
  const consumedSearchRef = useRef<string | null>(null);
  const labelRef = useRef(label);
  useEffect(() => {
    labelRef.current = label;
  });

  // Hydrate `?spec=<base64url>` share links strictly in memory and clean query param
  useEffect(() => {
    if (!location.search || consumedSearchRef.current === location.search) return;
    const params = new URLSearchParams(location.search);
    const encoded = params.get(DESIGN_SPEC_URL_PARAM);
    if (!encoded) return;
    consumedSearchRef.current = location.search;
    const decoded = decodeDesignSpecFromUrlParam(encoded);
    if (decoded) {
      updateDesignMdSession((prev) => ({
        ...prev,
        customSpecs: [decoded, ...prev.customSpecs],
        activeSpecId: decoded.id,
      }));
      toast.success(labelRef.current("importedFromUrl", { title: decoded.name }));
    }
    navigate(location.pathname, { replace: true });
  }, [location.search, location.pathname, navigate]);

  // One-time read-only legacy localStorage recovery into memory (zero localStorage writes)
  useEffect(() => {
    if (getDesignMdSessionSnapshot().legacyInitialized) return;
    const recovered = readLegacySpecsReadOnly();
    updateDesignMdSession((prev) => {
      if (prev.legacyInitialized) return prev;
      const existingIds = new Set(prev.customSpecs.map((s) => s.id));
      const additions = recovered.filter((r) => !existingIds.has(r.id));
      return {
        ...prev,
        legacyInitialized: true,
        legacyCount: additions.length,
        customSpecs: [...prev.customSpecs, ...additions],
      };
    });
  }, []);

  const allSpecs = useMemo<readonly DesignSystemSpec[]>(
    () => [...DESIGN_MD_PRESETS, ...customSpecs],
    [customSpecs],
  );

  const activeSpec: DesignSystemSpec = useMemo(() => {
    return (
      allSpecs.find((item) => item.id === activeSpecId) ?? DESIGN_MD_PRESETS[0]
    );
  }, [allSpecs, activeSpecId]);

  const setCustomSpecs = (
    updater: (prev: DesignSystemSpec[]) => DesignSystemSpec[],
  ) =>
    updateDesignMdSession((prev) => ({
      ...prev,
      customSpecs: updater(prev.customSpecs),
    }));

  const setActiveSpecId = (id: string) =>
    updateDesignMdSession((prev) => ({ ...prev, activeSpecId: id }));

  const setExportLocaleOverride = (locale: DesignMdExportLocale | null) =>
    updateDesignMdSession((prev) => ({ ...prev, exportLocaleOverride: locale }));

  const setLegacyBannerDismissed = (dismissed: boolean) =>
    updateDesignMdSession((prev) => ({
      ...prev,
      legacyBannerDismissed: dismissed,
    }));

  // Handle pure in-memory bidirectional writeback / send from Typography Lab & Frontend Specs
  useEffect(() => {
    const routeState = (location.state ?? null) as DesignMdInboundRouteState | null;
    if (
      !routeState ||
      (routeState.source !== "typography-writeback" &&
        routeState.source !== "typography-send" &&
        routeState.source !== "frontend-specs-send") ||
      consumedLocationKey.current === location.key
    ) {
      return;
    }

    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled || consumedLocationKey.current === location.key) return;
      consumedLocationKey.current = location.key;
      const translate = labelRef.current;

      // Ensure legacy records are loaded before matching targetSpecId
      if (!getDesignMdSessionSnapshot().legacyInitialized) {
        const recovered = readLegacySpecsReadOnly();
        updateDesignMdSession((prev) => {
          if (prev.legacyInitialized) return prev;
          const existingIds = new Set(prev.customSpecs.map((s) => s.id));
          const additions = recovered.filter((r) => !existingIds.has(r.id));
          return {
            ...prev,
            legacyInitialized: true,
            legacyCount: additions.length,
            customSpecs: [...prev.customSpecs, ...additions],
          };
        });
      }

      const snap = getDesignMdSessionSnapshot();

      if (routeState.source === "frontend-specs-send") {
        const currentActive =
          [...DESIGN_MD_PRESETS, ...snap.customSpecs].find(
            (item) => item.id === snap.activeSpecId,
          ) ?? DESIGN_MD_PRESETS[0];

        if (currentActive.isPreset) {
          const forked = forkDesignSystemSpec(currentActive);
          const merged = mergeFrontendSpecIntoDesignSpec(forked, routeState);
          updateDesignMdSession((prev) => ({
            ...prev,
            customSpecs: [merged, ...prev.customSpecs],
            activeSpecId: merged.id,
          }));
          toast.success(
            translate("frontendSpecPresetForked", { term: routeState.specTerm }),
          );
        } else {
          const merged = mergeFrontendSpecIntoDesignSpec(
            currentActive,
            routeState,
          );
          updateDesignMdSession((prev) => ({
            ...prev,
            customSpecs: prev.customSpecs.map((item) =>
              item.id === merged.id ? merged : item,
            ),
            activeSpecId: merged.id,
          }));
          toast.success(
            translate("frontendSpecMerged", {
              term: routeState.specTerm,
              title: merged.name,
            }),
          );
        }
      } else if (routeState.source === "typography-writeback") {
        const presetTarget = DESIGN_MD_PRESETS.find(
          (p) => p.id === routeState.targetSpecId,
        );
        const customTarget = snap.customSpecs.find(
          (s) => s.id === routeState.targetSpecId,
        );

        if (presetTarget || routeState.isPreset) {
          const base = presetTarget ?? customTarget ?? DESIGN_MD_PRESETS[0];
          const forked = forkDesignSystemSpec(base);
          const nextSpec: DesignSystemSpec = {
            ...forked,
            typography: { ...routeState.typographyPatch },
            updatedAt: new Date().toISOString(),
          };
          updateDesignMdSession((prev) => ({
            ...prev,
            customSpecs: [nextSpec, ...prev.customSpecs],
            activeSpecId: nextSpec.id,
          }));
          toast.success(translate("writebackPresetForked"));
        } else if (customTarget) {
          const updated: DesignSystemSpec = {
            ...customTarget,
            typography: { ...routeState.typographyPatch },
            updatedAt: new Date().toISOString(),
          };
          updateDesignMdSession((prev) => ({
            ...prev,
            customSpecs: prev.customSpecs.map((item) =>
              item.id === updated.id ? updated : item,
            ),
            activeSpecId: updated.id,
          }));
          toast.success(
            translate("writebackApplied", { title: updated.name }),
          );
        } else {
          const base = forkDesignSystemSpec(DESIGN_MD_PRESETS[0]);
          const created: DesignSystemSpec = {
            ...base,
            name: routeState.targetSpecName || "Typography Spec",
            nameZh: undefined,
            typography: { ...routeState.typographyPatch },
          };
          updateDesignMdSession((prev) => ({
            ...prev,
            customSpecs: [created, ...prev.customSpecs],
            activeSpecId: created.id,
          }));
          toast.success(translate("importedFromTypography"));
        }
      } else {
        const base = forkDesignSystemSpec(DESIGN_MD_PRESETS[0]);
        const created: DesignSystemSpec = {
          ...base,
          name: `${routeState.presetName} — Typography`,
          nameZh: undefined,
          typography: { ...routeState.typographyPatch },
        };
        updateDesignMdSession((prev) => ({
          ...prev,
          customSpecs: [created, ...prev.customSpecs],
          activeSpecId: created.id,
        }));
        toast.success(translate("importedFromTypography"));
      }

      // Immediately clear route state to prevent duplicate overwrite on refresh
      navigate(location.pathname, { replace: true, state: null });
    });

    return () => {
      cancelled = true;
    };
  }, [location.key, location.pathname, location.state, navigate]);

  const handleImportColors = (hexColors: readonly string[]) => {
    if (hexColors.length === 0) return;
    history.pushSnapshot(structuredClone(customSpecs));
    if (activeSpec.isPreset) {
      const forked = forkDesignSystemSpec(activeSpec);
      const next = applyPaletteColorsToSpec(forked, hexColors);
      updateDesignMdSession((prev) => ({
        ...prev,
        customSpecs: [next, ...prev.customSpecs],
        activeSpecId: next.id,
      }));
      toast.success(label("importedColorsForked", { count: hexColors.length }));
    } else {
      const next = applyPaletteColorsToSpec(activeSpec, hexColors);
      updateDesignMdSession((prev) => ({
        ...prev,
        customSpecs: prev.customSpecs.map((item) =>
          item.id === next.id ? next : item,
        ),
      }));
      toast.success(label("importedColorsApplied", { count: hexColors.length }));
    }
  };

  const handleUpdateActiveSpec = (
    updater: (prev: DesignSystemSpec) => DesignSystemSpec,
  ) => {
    if (activeSpec.isPreset) return;
    history.pushSnapshot(structuredClone(customSpecs));
    setCustomSpecs((prev) =>
      prev.map((item) => (item.id === activeSpec.id ? updater(item) : item)),
    );
  };

  const handleUndo = useCallback(() => {
    const prevSpecs = history.undo(
      structuredClone(getDesignMdSessionSnapshot().customSpecs),
    );
    if (!prevSpecs) return;
    updateDesignMdSession((prev) => ({
      ...prev,
      customSpecs: prevSpecs,
    }));
  }, [history]);

  const handleRedo = useCallback(() => {
    const nextSpecs = history.redo(
      structuredClone(getDesignMdSessionSnapshot().customSpecs),
    );
    if (!nextSpecs) return;
    updateDesignMdSession((prev) => ({
      ...prev,
      customSpecs: nextSpecs,
    }));
  }, [history]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (isEditableKeyboardTarget(event.target)) return;
      const key = event.key.toLowerCase();
      if (key === "z" && !event.shiftKey) {
        event.preventDefault();
        handleUndo();
      } else if (key === "y" || (key === "z" && event.shiftKey)) {
        event.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  const handleForkActiveSpec = () => {
    const forked = forkDesignSystemSpec(activeSpec);
    setCustomSpecs((prev) => [forked, ...prev]);
    setActiveSpecId(forked.id);
    toast.success(label("forkCreated", { title: forked.name }));
  };

  const handleDeleteCustomSpec = () => {
    if (activeSpec.isPreset) return;
    setCustomSpecs((prev) => prev.filter((item) => item.id !== activeSpec.id));
    setActiveSpecId(DESIGN_MD_PRESETS[0].id);
    toast.success(label("deletedCopy"));
  };

  const handleCopyText = async (text: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) toast.success(label("copied"));
    else toast.error(label("copyFailed"));
  };

  const handleDownloadText = (text: string, fileName: string, mime: string) => {
    downloadBlob(new Blob([text], { type: mime }), fileName);
  };

  const handleCopyMarkdown = () => {
    const md = serializeDesignSpecToMarkdown(activeSpec, exportLocale);
    void handleCopyText(md);
  };

  const handleCopyForAi = () => {
    const prompt = serializeCopyForAi(activeSpec, exportLocale);
    void handleCopyText(prompt);
  };

  const handleCopyShareLink = async () => {
    const url = buildDesignSpecShareUrl(activeSpec);
    const ok = await copyTextToClipboard(url);
    if (ok) toast.success(label("shareLinkCopied"));
    else toast.error(label("copyFailed"));
  };

  const handleDownloadMarkdown = () => {
    const md = serializeDesignSpecToMarkdown(activeSpec, exportLocale);
    handleDownloadText(md, "DESIGN.md", "text/markdown;charset=utf-8");
  };

  const handleExportLegacyBackup = () => {
    const payload = JSON.stringify(
      {
        schema: "web-box:design-spec-bundle:v2",
        exportedAt: new Date().toISOString(),
        specs: customSpecs,
      },
      null,
      2,
    );
    handleDownloadText(
      payload,
      "design-md-backup-v2.json",
      "application/json;charset=utf-8",
    );
    toast.success(label("legacyExported"));
  };

  const handleImportFile = async (file?: File) => {
    if (!file) return;
    try {
      const raw = await file.text();
      if (file.name.toLowerCase().endsWith(".json")) {
        const importedSpecs = parseDesignSpecJsonImport(raw);
        history.pushSnapshot(structuredClone(customSpecs));
        setCustomSpecs((prev) => [...importedSpecs, ...prev]);
        setActiveSpecId(importedSpecs[0].id);
        if (importedSpecs.length === 1) {
          toast.success(
            label("importedSpec", { title: importedSpecs[0].name }),
          );
        } else {
          toast.success(
            label("importedLegacyCount", { count: importedSpecs.length }),
          );
        }
        return;
      }

      const result = parseMarkdownToDesignSpec(raw, {
        title: file.name.replace(/\.(md|markdown)$/i, ""),
      });
      setCustomSpecs((prev) => [result.spec, ...prev]);
      setActiveSpecId(result.spec.id);
      if (result.translatedFromJapanese) {
        setExportLocaleOverride("en");
        toast.success(label("importedJapaneseTranslated"));
      } else {
        toast.success(label("importedSpec", { title: result.spec.name }));
      }
    } catch {
      toast.error(label("importInvalid"));
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleTuneInTypography = () => {
    const sourceTitle = zh
      ? activeSpec.nameZh || activeSpec.name
      : activeSpec.name;
    const state: TypographyRouteState = {
      source: "design-md",
      specId: activeSpec.id,
      specName: sourceTitle,
      sourceTitle,
      isPreset: activeSpec.isPreset,
      colorMode: activeSpec.colorMode,
      typography: { ...activeSpec.typography },
      previewColors: designSystemSpecToPreviewColors(activeSpec),
      designMdContent: serializeDesignSpecToMarkdown(activeSpec, exportLocale),
    };
    navigate("/design/typography", { state });
  };

  const handleVerifyInFrontendSpecs = () => {
    const sourceTitle = zh
      ? activeSpec.nameZh || activeSpec.name
      : activeSpec.name;
    const state: FrontendSpecsRouteState = {
      designSpec: designSystemSpecToDesignSpec(activeSpec),
      sourceTitle,
    };
    navigate("/dev/frontend-specs", { state });
  };

  const handleExportCurrentJson = () => {
    const json = serializeDesignSpecToJson(activeSpec);
    handleDownloadText(
      json,
      `${activeSpec.id}.design-spec.json`,
      "application/json;charset=utf-8",
    );
  };

  return (
    <ToolPageLayout
      title={copy.tool("design-md", "name")}
      description={copy.tool("design-md", "description")}
      className="dm-page"
    >
      <Toaster position="bottom-right" theme={resolvedTheme} richColors />

      <div className="dm-workspace">
        {/* Top single-row compact toolbar (DESIGN.md Content-First) */}
        <div className="dm-toolbar">
          <div className="dm-toolbar-left">
            <select
              aria-label={label("presetSelectAria")}
              className="dm-preset-select"
              value={activeSpec.id}
              onChange={(e) => setActiveSpecId(e.target.value)}
            >
              <optgroup label={label("groupPresets")}>
                {DESIGN_MD_PRESETS.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {zh ? preset.nameZh || preset.name : preset.name}
                  </option>
                ))}
              </optgroup>
              {customSpecs.length > 0 && (
                <optgroup label={label("groupCustom")}>
                  {customSpecs.map((item) => (
                    <option key={item.id} value={item.id}>
                      ★ {zh ? item.nameZh || item.name : item.name}
                    </option>
                  ))}
                </optgroup>
              )}
            </select>

            <button
              type="button"
              className="dm-btn"
              onClick={handleForkActiveSpec}
              title={label("forkCopy")}
            >
              <CopyPlus size={14} aria-hidden="true" />
              {label("forkCopy")}
            </button>

            {!activeSpec.isPreset && (
              <button
                type="button"
                className="dm-btn dm-btn--danger"
                onClick={handleDeleteCustomSpec}
                title={label("deleteCopy")}
              >
                <Trash2 size={14} aria-hidden="true" />
                {label("deleteCopy")}
              </button>
            )}

            <button
              type="button"
              className="dm-btn"
              onClick={() => fileInputRef.current?.click()}
              title={label("importFileHint")}
            >
              <Upload size={14} aria-hidden="true" />
              {label("importFile")}
            </button>

            <button
              type="button"
              className="dm-icon-btn"
              disabled={!history.canUndo}
              onClick={handleUndo}
              title={label("undo")}
              aria-label={label("undo")}
            >
              <Undo2 size={14} aria-hidden="true" />
            </button>

            <button
              type="button"
              className="dm-icon-btn"
              disabled={!history.canRedo}
              onClick={handleRedo}
              title={label("redo")}
              aria-label={label("redo")}
            >
              <Redo2 size={14} aria-hidden="true" />
            </button>

            <input
              ref={fileInputRef}
              hidden
              type="file"
              accept=".md,.markdown,.json,application/json,text/markdown"
              onChange={(e) => void handleImportFile(e.target.files?.[0])}
            />
          </div>

          <div className="dm-toolbar-right">
            <button
              type="button"
              className="dm-btn"
              onClick={handleTuneInTypography}
            >
              <Type size={14} aria-hidden="true" />
              {label("tuneInTypography")}
            </button>

            <button
              type="button"
              className="dm-btn"
              onClick={handleVerifyInFrontendSpecs}
            >
              <Layers size={14} aria-hidden="true" />
              {label("verifyInSpecs")}
            </button>

            <button
              type="button"
              className="dm-btn dm-btn--accent"
              onClick={handleCopyMarkdown}
            >
              <Copy size={14} aria-hidden="true" />
              {label("copyContent")}
            </button>

            <button
              type="button"
              className="dm-btn"
              onClick={handleCopyForAi}
              title={label("copyForAi")}
            >
              <Sparkles size={14} aria-hidden="true" />
              {label("copyForAi")}
            </button>

            <button
              type="button"
              className="dm-btn"
              onClick={handleDownloadMarkdown}
              title={label("downloadMd")}
            >
              <Download size={14} aria-hidden="true" />
              .md
            </button>

            <button
              type="button"
              className="dm-btn"
              onClick={handleExportCurrentJson}
              title={label("downloadJson")}
            >
              JSON
            </button>

            <button
              type="button"
              className="dm-icon-btn"
              onClick={() => void handleCopyShareLink()}
              title={label("shareLink")}
              aria-label={label("shareLink")}
            >
              <Link2 size={14} aria-hidden="true" />
            </button>

            <ToolHelpButton toolId="design-md" />
          </div>
        </div>

        {/* One-time read-only legacy storage recovery banner (zero localStorage writes) */}
        {legacyCount > 0 && !legacyBannerDismissed && (
          <div className="dm-legacy-banner" role="status">
            <div className="dm-legacy-banner-text">
              <ArchiveRestore size={14} aria-hidden="true" />
              <span>{label("legacyDetectedBanner", { count: legacyCount })}</span>
            </div>
            <div className="dm-legacy-banner-actions">
              <button
                type="button"
                className="dm-btn dm-btn--sm"
                onClick={handleExportLegacyBackup}
              >
                <Download size={12} aria-hidden="true" />
                {label("exportLegacyBackup")}
              </button>
              <button
                type="button"
                className="dm-btn dm-btn--sm"
                onClick={() => setLegacyBannerDismissed(true)}
              >
                {label("dismiss")}
              </button>
            </div>
          </div>
        )}

        {/* Desktop two-column workbench (independent scrollable left editor + right isolated stage) */}
        <div className="dm-workbench">
          <DesignSpecEditorPanel
            spec={activeSpec}
            onChange={handleUpdateActiveSpec}
            onFork={handleForkActiveSpec}
            onTuneInTypography={handleTuneInTypography}
            onImportColors={handleImportColors}
          />

          <DesignSpecPreviewStage
            spec={activeSpec}
            activeTab={activeTab}
            exportLocale={exportLocale}
            onSelectTab={setActiveTab}
            onSelectExportLocale={setExportLocaleOverride}
            onCopyText={(text) => void handleCopyText(text)}
            onDownloadText={handleDownloadText}
          />
        </div>
      </div>
    </ToolPageLayout>
  );
}
