/**
 * @file Font Studio workbench page (/design/font-studio) — Phase 1:
 * Binary table parsing, multi-font in-memory comparison, Variable Axes & OpenType
 * feature live testing, paginated CJK-friendly Glyph Map, standalone GlyphCanvas
 * vector inspector with SVG export, and pure in-memory handoff to Typography Lab.
 *
 * 字体工坊主页面：遵循 DESIGN.md 内容优先与零布局抖动规范，严格纯内存运行（零上传、零持久化）。
 */
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
} from "react";
import { useNavigate } from "react-router-dom";
import { ArrowUpRight, FolderOpen, Moon, Sun, Upload, X } from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import type {
  FontDocument,
  FontStudioToTypographyState,
  FontStudioViewTab,
} from "../../types/fontStudio";
import {
  loadFontFile,
  unregisterFontDocument,
} from "../../utils/fontStudio/fontParser";
import FontSidebar from "./components/FontSidebar";
import LiveTesterView from "./components/LiveTesterView";
import GlyphMapView from "./components/GlyphMapView";
import GlyphCanvas from "./components/GlyphCanvas";
import TablesView from "./components/TablesView";
import { useFontStudioTranslation } from "./i18n";
import "./font-studio.css";

function pickDefaultGlyphIndex(doc: FontDocument): number | null {
  if (!doc.vectorSupported || doc.metrics.glyphCount === 0) return null;
  // Prefer uppercase 'A' (U+0041), then 'a' (U+0061), then first mapped glyph
  const preferred = [0x0041, 0x0061, 0x4e2d, 0x6c38];
  for (const cp of preferred) {
    const matches = doc.searchGlyphs(
      `U+${cp.toString(16).toUpperCase().padStart(4, "0")}`,
    );
    if (matches.length > 0) return matches[0];
  }
  return doc.metrics.glyphCount > 1 ? 1 : 0;
}

export default function FontStudioPage() {
  const copy = useCatalogTranslation();
  const { t } = useFontStudioTranslation();
  const { resolvedTheme } = useTheme();
  const navigate = useNavigate();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);

  // Strictly pure in-memory state (zero persistence)
  const [fonts, setFonts] = useState<FontDocument[]>([]);
  const [activeFontId, setActiveFontId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<FontStudioViewTab>("tester");
  const [previewTheme, setPreviewTheme] = useState<"light" | "dark">(() =>
    resolvedTheme === "dark" ? "dark" : "light",
  );
  const [isDragging, setIsDragging] = useState(false);

  const [axisValuesByFont, setAxisValuesByFont] = useState<
    Record<string, Record<string, number>>
  >({});
  const [featuresByFont, setFeaturesByFont] = useState<
    Record<string, Record<string, boolean>>
  >({});
  const [selectedGlyphByFont, setSelectedGlyphByFont] = useState<
    Record<string, number | null>
  >({});

  const activeDoc = useMemo(
    () => fonts.find((f) => f.id === activeFontId) ?? fonts[0] ?? null,
    [fonts, activeFontId],
  );

  const handleFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      const loadedDocs: FontDocument[] = [];
      for (const file of files) {
        try {
          const doc = await loadFontFile(file);
          loadedDocs.push(doc);
        } catch (err) {
          const reason = err instanceof Error ? err.message : String(err);
          toast.error(t("loadedPartialError", { name: file.name, reason }));
        }
      }

      if (loadedDocs.length === 0) return;

      setFonts((prev) => [...prev, ...loadedDocs]);
      setActiveFontId(loadedDocs[loadedDocs.length - 1].id);

      setAxisValuesByFont((prev) => {
        const next = { ...prev };
        for (const doc of loadedDocs) {
          const defaults: Record<string, number> = {};
          for (const axis of doc.axes) {
            defaults[axis.tag] = axis.defaultValue;
          }
          next[doc.id] = defaults;
        }
        return next;
      });

      setFeaturesByFont((prev) => {
        const next = { ...prev };
        for (const doc of loadedDocs) {
          next[doc.id] = {};
        }
        return next;
      });

      setSelectedGlyphByFont((prev) => {
        const next = { ...prev };
        for (const doc of loadedDocs) {
          next[doc.id] = pickDefaultGlyphIndex(doc);
        }
        return next;
      });

      toast.success(t("loadedSuccess", { count: loadedDocs.length }));
    },
    [t],
  );

  // Full-window drag & drop support
  useEffect(() => {
    const onDragEnter = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes("Files")) return;
      e.preventDefault();
      dragDepthRef.current += 1;
      setIsDragging(true);
    };
    const onDragOver = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes("Files")) return;
      e.preventDefault();
    };
    const onDragLeave = (e: DragEvent) => {
      if (!e.dataTransfer?.types?.includes("Files")) return;
      e.preventDefault();
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setIsDragging(false);
    };
    const onDrop = (e: DragEvent) => {
      e.preventDefault();
      dragDepthRef.current = 0;
      setIsDragging(false);
      if (e.dataTransfer?.files && e.dataTransfer.files.length > 0) {
        void handleFiles(e.dataTransfer.files);
      }
    };

    window.addEventListener("dragenter", onDragEnter);
    window.addEventListener("dragover", onDragOver);
    window.addEventListener("dragleave", onDragLeave);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onDragEnter);
      window.removeEventListener("dragover", onDragOver);
      window.removeEventListener("dragleave", onDragLeave);
      window.removeEventListener("drop", onDrop);
    };
  }, [handleFiles]);

  function handleFileInputChange(e: ChangeEvent<HTMLInputElement>) {
    if (e.target.files && e.target.files.length > 0) {
      void handleFiles(e.target.files);
    }
    e.target.value = "";
  }

  function handleRemoveFont(doc: FontDocument) {
    unregisterFontDocument(doc);
    setFonts((prev) => {
      const remaining = prev.filter((item) => item.id !== doc.id);
      if (activeFontId === doc.id) {
        setActiveFontId(remaining[0]?.id ?? null);
      }
      return remaining;
    });
    setAxisValuesByFont((prev) => {
      const next = { ...prev };
      delete next[doc.id];
      return next;
    });
    setFeaturesByFont((prev) => {
      const next = { ...prev };
      delete next[doc.id];
      return next;
    });
    setSelectedGlyphByFont((prev) => {
      const next = { ...prev };
      delete next[doc.id];
      return next;
    });
    toast.success(t("removedFont", { name: doc.metadata.familyName }));
  }

  function handleTryInTypography() {
    if (!activeDoc) return;
    // Keep FontFace registered in document.fonts for Typography Lab to render immediately
    const state: FontStudioToTypographyState = {
      source: "font-studio",
      fontFamily: activeDoc.runtimeFamilyName,
      displayName: activeDoc.metadata.familyName,
      isMonoHint: Boolean(activeDoc.metrics.isFixedPitch),
    };
    navigate("/design/typography", { state });
  }

  const activeAxes = useMemo(
    () => (activeDoc ? (axisValuesByFont[activeDoc.id] ?? {}) : {}),
    [activeDoc, axisValuesByFont],
  );
  const activeFeatures = useMemo(
    () => (activeDoc ? (featuresByFont[activeDoc.id] ?? {}) : {}),
    [activeDoc, featuresByFont],
  );
  const activeGlyphIndex = activeDoc
    ? (selectedGlyphByFont[activeDoc.id] ?? null)
    : null;

  const activeGlyphModel = useMemo(() => {
    if (!activeDoc || activeGlyphIndex === null) return null;
    return activeDoc.getGlyphAt(activeGlyphIndex);
  }, [activeDoc, activeGlyphIndex]);

  const fontVariationSettings = useMemo(() => {
    if (!activeDoc || activeDoc.axes.length === 0) return undefined;
    return activeDoc.axes
      .map(
        (axis) => `"${axis.tag}" ${activeAxes[axis.tag] ?? axis.defaultValue}`,
      )
      .join(", ");
  }, [activeDoc, activeAxes]);

  const fontFeatureSettings = useMemo(() => {
    const enabled = Object.entries(activeFeatures)
      .filter(([, on]) => on)
      .map(([tag]) => `"${tag}" 1`);
    return enabled.length > 0 ? enabled.join(", ") : undefined;
  }, [activeFeatures]);

  function handleAxisChange(tag: string, value: number) {
    if (!activeDoc) return;
    setAxisValuesByFont((prev) => ({
      ...prev,
      [activeDoc.id]: {
        ...(prev[activeDoc.id] ?? {}),
        [tag]: value,
      },
    }));
  }

  function handleResetAxes() {
    if (!activeDoc) return;
    const defaults: Record<string, number> = {};
    for (const axis of activeDoc.axes) {
      defaults[axis.tag] = axis.defaultValue;
    }
    setAxisValuesByFont((prev) => ({
      ...prev,
      [activeDoc.id]: defaults,
    }));
    toast.success(t("resetAxesDone"));
  }

  function handleToggleFeature(tag: string) {
    if (!activeDoc) return;
    setFeaturesByFont((prev) => {
      const current = prev[activeDoc.id] ?? {};
      return {
        ...prev,
        [activeDoc.id]: {
          ...current,
          [tag]: !current[tag],
        },
      };
    });
  }

  function handleSelectGlyph(index: number) {
    if (!activeDoc) return;
    setSelectedGlyphByFont((prev) => ({
      ...prev,
      [activeDoc.id]: index,
    }));
    setActiveView("inspector");
  }

  return (
    <ToolPageLayout
      title={copy.tool("font-studio", "name")}
      description={copy.tool("font-studio", "description")}
      className="fs-page"
    >
      <Toaster position="bottom-right" theme={resolvedTheme} richColors />

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".ttf,.otf,.woff,.woff2"
        className="sr-only"
        aria-label={t("openFonts")}
        onChange={handleFileInputChange}
      />

      {isDragging && (
        <div className="fs-drag-overlay" role="status">
          <div className="fs-drag-overlay-card">
            <Upload size={28} aria-hidden="true" />
            <span>{t("dropActiveOverlay")}</span>
          </div>
        </div>
      )}

      <div className="fs-workspace">
        {/* Top Single-Row Compact Toolbar */}
        <div className="fs-toolbar">
          <div className="fs-toolbar-left">
            <button
              type="button"
              className="fs-btn fs-btn--primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <FolderOpen size={14} aria-hidden="true" />
              {t("openFonts")}
            </button>

            {fonts.length > 0 && (
              <div
                className="fs-font-pills"
                role="tablist"
                aria-label={t("loadedCount", { count: fonts.length })}
              >
                {fonts.map((doc) => {
                  const isActive = activeDoc?.id === doc.id;
                  return (
                    <div
                      key={doc.id}
                      className={`fs-font-pill${isActive ? " is-active" : ""}`}
                    >
                      <button
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        className="fs-font-pill-btn"
                        title={`${doc.metadata.fullName} (${doc.fileName})`}
                        onClick={() => setActiveFontId(doc.id)}
                      >
                        <span className="fs-font-pill-name">
                          {doc.metadata.familyName}
                        </span>
                        <span className="fs-format-badge">
                          {doc.format.toUpperCase()}
                        </span>
                        {doc.axes.length > 0 && (
                          <span className="fs-format-badge fs-format-badge--vf">
                            {t("variableBadge")}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        className="fs-font-pill-close"
                        aria-label={t("removeFont", {
                          name: doc.metadata.familyName,
                        })}
                        onClick={() => handleRemoveFont(doc)}
                      >
                        <X size={12} aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="fs-toolbar-right">
            <button
              type="button"
              className="fs-btn"
              disabled={!activeDoc}
              onClick={handleTryInTypography}
            >
              {t("tryInTypography")}
              <ArrowUpRight size={14} aria-hidden="true" />
            </button>
            <ToolHelpButton toolId="font-studio" />
          </div>
        </div>

        {/* Empty State vs Two-Column Workbench */}
        {!activeDoc ? (
          <div
            className={`fs-empty-dropzone${isDragging ? " is-dragover" : ""}`}
          >
            <div className="fs-empty-icon" aria-hidden="true">
              <Upload size={24} />
            </div>
            <div className="fs-empty-title">{t("dropTitle")}</div>
            <p className="fs-empty-sub">{t("dropSubtitle")}</p>
            <div className="fs-empty-formats">
              <span className="fs-format-badge">.TTF</span>
              <span className="fs-format-badge">.OTF</span>
              <span className="fs-format-badge">.WOFF</span>
              <span className="fs-format-badge">.WOFF2</span>
            </div>
            <button
              type="button"
              className="fs-btn fs-btn--primary"
              onClick={() => fileInputRef.current?.click()}
            >
              <FolderOpen size={14} aria-hidden="true" />
              {t("dropAction")}
            </button>
            <span className="fs-empty-privacy">{t("dropPrivacy")}</span>
          </div>
        ) : (
          <div className="fs-workbench">
            <FontSidebar
              doc={activeDoc}
              axisValues={activeAxes}
              enabledFeatures={activeFeatures}
              onAxisChange={handleAxisChange}
              onResetAxes={handleResetAxes}
              onToggleFeature={handleToggleFeature}
            />

            <section className="fs-stage-shell" aria-label={t("viewsAria")}>
              {/* Stage Top Bar */}
              <div className="fs-stage-bar">
                <div
                  className="fs-segmented"
                  role="tablist"
                  aria-label={t("viewsAria")}
                >
                  {(
                    [
                      ["tester", t("tabTester")],
                      ["glyphs", t("tabGlyphs")],
                      ["inspector", t("tabInspector")],
                      ["tables", t("tabTables")],
                    ] as const
                  ).map(([viewId, label]) => (
                    <button
                      key={viewId}
                      type="button"
                      role="tab"
                      aria-selected={activeView === viewId}
                      className={`fs-seg-btn${activeView === viewId ? " is-active" : ""}`}
                      onClick={() => setActiveView(viewId)}
                    >
                      {label}
                    </button>
                  ))}
                </div>

                <div
                  className="fs-segmented"
                  role="group"
                  aria-label="Canvas theme"
                >
                  <button
                    type="button"
                    className={`fs-seg-btn${previewTheme === "light" ? " is-active" : ""}`}
                    aria-pressed={previewTheme === "light"}
                    onClick={() => setPreviewTheme("light")}
                  >
                    <Sun size={13} aria-hidden="true" />
                    {t("themeLight")}
                  </button>
                  <button
                    type="button"
                    className={`fs-seg-btn${previewTheme === "dark" ? " is-active" : ""}`}
                    aria-pressed={previewTheme === "dark"}
                    onClick={() => setPreviewTheme("dark")}
                  >
                    <Moon size={13} aria-hidden="true" />
                    {t("themeDark")}
                  </button>
                </div>
              </div>

              {/* Active Stage View */}
              {activeView === "tester" && (
                <LiveTesterView
                  doc={activeDoc}
                  previewTheme={previewTheme}
                  fontVariationSettings={fontVariationSettings}
                  fontFeatureSettings={fontFeatureSettings}
                />
              )}

              {activeView === "glyphs" && (
                <GlyphMapView
                  doc={activeDoc}
                  previewTheme={previewTheme}
                  selectedGlyphIndex={activeGlyphIndex}
                  onSelectGlyph={handleSelectGlyph}
                />
              )}

              {activeView === "inspector" && (
                <GlyphCanvas
                  doc={activeDoc}
                  glyph={activeGlyphModel}
                  previewTheme={previewTheme}
                />
              )}

              {activeView === "tables" && <TablesView doc={activeDoc} />}
            </section>
          </div>
        )}
      </div>
    </ToolPageLayout>
  );
}
