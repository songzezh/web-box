/**
 * @file Typography Lab workbench page under the Design module (/design/typography).
 * Strictly pure in-memory (zero localStorage / sessionStorage / IndexedDB) and
 * zero external font network requests. Follows DESIGN.md Content-First & Zero Layout Shift.
 *
 * 字体排版实验室主页面：紧凑单行工具栏 + 左右双栏独立滚动工作台，支持字阶比例尺与流式 clamp()、
 * 零外链跨平台 CJK 字体栈、4 种隔离实景预览、固定高度导出区及与 Design.md / Frontend Specs 纯内存联动。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Check, FileCode2, Layers, RotateCcw, X } from "lucide-react";
import { Toaster, toast } from "sonner";
import { ToolPageLayout } from "../../components/Tools";
import { ToolHelpButton } from "../../components/help";
import { useTheme } from "../../hooks/useTheme";
import { useCatalogTranslation } from "../../i18n/useCatalogTranslation";
import type {
  ScaleMode,
  TypographyLinkContext,
  TypographyRouteState,
  TypographySpecimenTab,
  TypographyState,
} from "../../types/typography";
import {
  TYPOGRAPHY_PRESETS,
  createStateFromPreset,
} from "../../data/typographyPresets";
import { computeTypeScale } from "../../utils/typography/scaleCalculator";
import {
  buildDesignMdRouteState,
  buildFrontendSpecsRouteState,
  hydrateTypographyState,
} from "../../utils/typography/designMdBridge";
import TypographyControlPanel from "./components/TypographyControlPanel";
import TypographyPreviewStage from "./components/TypographyPreviewStage";
import TypographyExportPanel from "./components/TypographyExportPanel";
import { useTypographyTranslation } from "./i18n";
import "./typography.css";

export default function TypographyPage() {
  const copy = useCatalogTranslation();
  const { isZh, t } = useTypographyTranslation();
  const { resolvedTheme } = useTheme();
  const location = useLocation();
  const navigate = useNavigate();

  const initialHydration = useMemo(
    () =>
      hydrateTypographyState(
        (location.state ?? null) as TypographyRouteState | null,
      ),
    [location.state],
  );

  // Strictly pure in-memory state (zero persistence)
  const [state, setState] = useState<TypographyState>(
    () => initialHydration.state,
  );
  const [linkContext, setLinkContext] = useState<TypographyLinkContext | null>(
    () => initialHydration.linkContext,
  );
  const [localFontName, setLocalFontName] = useState<string | null>(
    () => initialHydration.fromFontStudioName ?? null,
  );
  const lastHydratedKeyRef = useRef<string | null>(null);
  const tRef = useRef(t);
  useEffect(() => {
    tRef.current = t;
  });

  useEffect(() => {
    const routeState = (location.state ?? null) as TypographyRouteState | null;
    if (!routeState || lastHydratedKeyRef.current === location.key) return;
    lastHydratedKeyRef.current = location.key;
    const hydrated = hydrateTypographyState(routeState);
    if (hydrated.fromFontStudioName) {
      toast.success(
        tRef.current("hydratedFromFontStudio", {
          name: hydrated.fromFontStudioName,
        }),
      );
    } else if (hydrated.fromDesignMdTitle) {
      toast.success(
        tRef.current("hydratedFromDesignMd", { title: hydrated.fromDesignMdTitle }),
      );
    }
  }, [location.key, location.state]);

  const levels = useMemo(() => computeTypeScale(state), [state]);

  function handleSelectPreset(presetId: string) {
    setLocalFontName(null);
    setState((prev) => {
      const next = createStateFromPreset(presetId);
      return {
        ...next,
        activeSpecimen: prev.activeSpecimen,
      };
    });
  }

  function handleSelectScaleMode(mode: ScaleMode) {
    setState((prev) => ({
      ...prev,
      scaleMode: mode,
    }));
  }

  function handleReset() {
    setLocalFontName(null);
    setState((prev) => {
      const resetState = createStateFromPreset(prev.presetId);
      return {
        ...resetState,
        activeSpecimen: prev.activeSpecimen,
      };
    });
    toast.success(t("resetDone"));
  }

  function handleClearLocalFont() {
    setLocalFontName(null);
    setState((prev) => {
      const resetState = createStateFromPreset(prev.presetId);
      return {
        ...prev,
        fonts: resetState.fonts,
      };
    });
  }

  function handleSendToDesignMd() {
    const routeState = buildDesignMdRouteState(state, isZh, linkContext);
    navigate("/design/design-md", { state: routeState });
  }

  function handleUnlinkContext() {
    setLinkContext(null);
    toast.success(t("unlinkedNotice"));
  }

  function handleVerifyInSpecs() {
    const routeState = buildFrontendSpecsRouteState(state, isZh, linkContext);
    navigate("/dev/frontend-specs", { state: routeState });
  }

  return (
    <ToolPageLayout
      title={copy.tool("typography", "name")}
      description={copy.tool("typography", "description")}
      className="tp-page"
    >
      <Toaster position="bottom-right" theme={resolvedTheme} richColors />

      <div className="tp-workspace">
        {/* Top single-row compact toolbar */}
        <div className="tp-toolbar">
          <div className="tp-toolbar-left">
            <select
              aria-label={t("presetLabel")}
              className="tp-preset-select"
              value={state.presetId}
              onChange={(e) => handleSelectPreset(e.target.value)}
            >
              {TYPOGRAPHY_PRESETS.map((preset) => (
                <option key={preset.id} value={preset.id}>
                  {isZh ? preset.nameZh : preset.name}
                </option>
              ))}
            </select>

            <div
              className="tp-segmented"
              role="group"
              aria-label={t("modeAria")}
            >
              <button
                type="button"
                className={`tp-seg-btn${state.scaleMode === "static" ? " is-active" : ""}`}
                aria-pressed={state.scaleMode === "static"}
                onClick={() => handleSelectScaleMode("static")}
              >
                {t("modeStatic")}
              </button>
              <button
                type="button"
                className={`tp-seg-btn${state.scaleMode === "fluid" ? " is-active" : ""}`}
                aria-pressed={state.scaleMode === "fluid"}
                onClick={() => handleSelectScaleMode("fluid")}
              >
                {t("modeFluid")}
              </button>
            </div>

            {localFontName && (
              <span
                className="tp-link-pill"
                title={t("localFontBadge", { name: localFontName })}
              >
                <span className="tp-link-pill-text">
                  {t("localFontBadge", { name: localFontName })}
                </span>
                <button
                  type="button"
                  className="tp-link-pill-close"
                  aria-label={t("clearLocalFont")}
                  title={t("clearLocalFont")}
                  onClick={handleClearLocalFont}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            )}

            {linkContext && (
              <span
                className="tp-link-pill"
                title={
                  linkContext.isPreset
                    ? t("writebackPresetHint")
                    : t("linkingBadge", { name: linkContext.specName })
                }
              >
                <span className="tp-link-pill-text">
                  {t("linkingBadge", { name: linkContext.specName })}
                </span>
                <button
                  type="button"
                  className="tp-link-pill-close"
                  aria-label={t("unlinkContext")}
                  title={t("unlinkContext")}
                  onClick={handleUnlinkContext}
                >
                  <X size={12} aria-hidden="true" />
                </button>
              </span>
            )}
          </div>

          <div className="tp-toolbar-right">
            <button
              type="button"
              className={`tp-btn${linkContext ? " tp-btn--accent" : ""}`}
              title={
                linkContext?.isPreset ? t("writebackPresetHint") : undefined
              }
              onClick={handleSendToDesignMd}
            >
              {linkContext ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <FileCode2 size={14} aria-hidden="true" />
              )}
              {linkContext ? t("writebackToSpec") : t("sendToDesignMd")}
            </button>
            <button
              type="button"
              className="tp-btn"
              onClick={handleVerifyInSpecs}
            >
              <Layers size={14} aria-hidden="true" />
              {t("verifyInSpecs")}
            </button>
            <button type="button" className="tp-btn" onClick={handleReset}>
              <RotateCcw size={14} aria-hidden="true" />
              {t("reset")}
            </button>
            <ToolHelpButton toolId="typography" />
          </div>
        </div>

        {/* Desktop two-column workbench */}
        <div className="tp-workbench">
          <TypographyControlPanel state={state} onChange={setState} />

          <div className="tp-right">
            <TypographyPreviewStage
              state={state}
              levels={levels}
              previewColors={linkContext?.previewColors}
              onSelectSpecimen={(activeSpecimen: TypographySpecimenTab) =>
                setState((prev) => ({ ...prev, activeSpecimen }))
              }
              onToggleTheme={(previewTheme) =>
                setState((prev) => ({ ...prev, previewTheme }))
              }
            />

            <TypographyExportPanel state={state} />
          </div>
        </div>
      </div>
    </ToolPageLayout>
  );
}
