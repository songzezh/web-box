/**
 * @file Right fixed-width independently scrollable Gradient Presets sidebar.
 * Displays all curated presets (Basic, Mesh, Aurora, Liquid, Halo, etc.) as pure
 * visual gradient preview blocks (hover tooltip + accessible label) with search,
 * mode category filter, prev/next/random quick navigation, and a footer link to
 * Import Palette Modal.
 *
 * 渐变实验室右边栏（精选预设库）：以 3 列高密度纯渐变视觉色块展示全部内置预设，支持关键词检索、模式分类筛选、上下/随机快捷切换及呼出配色工具色卡导入弹窗。
 */
import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FolderInput,
  Search,
  Shuffle,
  X,
} from "lucide-react";
import type {
  GradientMode,
  GradientPreset,
} from "../../../types/gradientStudio.ts";
import {
  buildBasicGradientCss,
  buildMeshGradientCssValue,
} from "../../../utils/gradientStudio/engine.ts";
import { useGradientStudioTranslation } from "../i18n.ts";

export interface GradientPresetsSidebarProps {
  presets: readonly GradientPreset[];
  activePresetId: string;
  onApplyPreset: (preset: GradientPreset) => void;
  onRandomPreset: () => void;
  onOpenImportModal: () => void;
  isDrawer?: boolean;
  onCloseDrawer?: () => void;
}

type ModeFilter = "all" | GradientMode;

function buildPresetThumbStyle(preset: GradientPreset) {
  if (preset.mode === "mesh") {
    return {
      backgroundColor: preset.meshBaseColor,
      backgroundImage: buildMeshGradientCssValue(
        preset.meshNodes.map((n, i) => ({
          ...n,
          id: `${preset.id}-${i}`,
        })),
      ),
    };
  }
  return {
    backgroundImage: buildBasicGradientCss(
      preset.basicType,
      preset.angle,
      preset.stops.map((s, i) => ({
        ...s,
        id: `${preset.id}-${i}`,
      })),
    ),
  };
}

export default function GradientPresetsSidebar({
  presets,
  activePresetId,
  onApplyPreset,
  onRandomPreset,
  onOpenImportModal,
  isDrawer = false,
  onCloseDrawer,
}: GradientPresetsSidebarProps) {
  const { isZh, label } = useGradientStudioTranslation();
  const [query, setQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<ModeFilter>("all");

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return presets.filter((preset) => {
      if (modeFilter !== "all" && preset.mode !== modeFilter) return false;
      if (!q) return true;
      const zhName = preset.name.zh.toLowerCase();
      const enName = preset.name.en.toLowerCase();
      const hexMatch = preset.stops.some((s) => s.color.toLowerCase().includes(q));
      return (
        zhName.includes(q) ||
        enName.includes(q) ||
        preset.id.toLowerCase().includes(q) ||
        preset.mode.includes(q) ||
        hexMatch
      );
    });
  }, [presets, modeFilter, query]);

  const handleStep = (delta: -1 | 1) => {
    if (filteredList.length === 0) return;
    const currentIdx = filteredList.findIndex((p) => p.id === activePresetId);
    const nextIdx =
      currentIdx < 0
        ? 0
        : (currentIdx + delta + filteredList.length) % filteredList.length;
    onApplyPreset(filteredList[nextIdx]);
  };

  return (
    <aside
      className={`gs-presets-sidebar${isDrawer ? " is-drawer" : ""}`}
      aria-label={label("presetsTitle")}
    >
      {/* Compact Header: Search + Filter + Quick Nav (no redundant favorites tab) */}
      <div className="gs-presets-header">
        {isDrawer && onCloseDrawer && (
          <div className="gs-presets-drawer-head">
            <h2 className="gs-section-title">
              {label("presetsTitle")}
              <span className="gs-count-badge gs-mono">{filteredList.length}</span>
            </h2>
            <button
              type="button"
              className="gs-icon-btn"
              onClick={onCloseDrawer}
              aria-label={label("cancelRecording")}
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
        )}

        {/* Search + Category filter */}
        <div className="gs-presets-filter-row">
          <div className="gs-presets-search-wrap">
            <Search size={12} className="gs-presets-search-icon" aria-hidden="true" />
            <input
              type="search"
              className="gs-presets-search-input"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={label("presetsSearchPlaceholder")}
              aria-label={label("presetsSearchPlaceholder")}
            />
          </div>
          <select
            className="gs-presets-mode-select"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as ModeFilter)}
            aria-label={label("modeAriaLabel")}
          >
            <option value="all">{label("presetsFilterAll")}</option>
            <option value="basic">{label("modeBasic")}</option>
            <option value="mesh">{label("modeMesh")}</option>
            <option value="aurora">{label("modeAurora")}</option>
            <option value="liquid">{label("modeLiquid")}</option>
            <option value="text">{label("modeText")}</option>
          </select>
        </div>

        {/* Quick Prev / Next / Random + Match Count */}
        <div className="gs-presets-nav-row">
          <div className="gs-head-actions">
            <button
              type="button"
              className="gs-icon-btn"
              disabled={filteredList.length === 0}
              onClick={() => handleStep(-1)}
              title={label("presetsPrev")}
              aria-label={label("presetsPrev")}
            >
              <ChevronLeft size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="gs-icon-btn"
              disabled={filteredList.length === 0}
              onClick={() => handleStep(1)}
              title={label("presetsNext")}
              aria-label={label("presetsNext")}
            >
              <ChevronRight size={14} aria-hidden="true" />
            </button>
            <button
              type="button"
              className="gs-icon-btn"
              onClick={onRandomPreset}
              title={label("randomPreset")}
              aria-label={label("randomPreset")}
            >
              <Shuffle size={13} aria-hidden="true" />
            </button>
          </div>
          <span className="gs-count-badge gs-mono">
            {filteredList.length} / {presets.length}
          </span>
        </div>
      </div>

      {/* Scrollable Pure-Gradient Thumbnail Grid */}
      <div className="gs-presets-scroll">
        {filteredList.length === 0 ? (
          <p className="gs-presets-empty">{label("presetsEmptySearch")}</p>
        ) : (
          <div className="gs-presets-grid-side">
            {filteredList.map((preset) => {
              const presetName = isZh ? preset.name.zh : preset.name.en;
              const isActive = preset.id === activePresetId;
              return (
                <div
                  key={preset.id}
                  className={`gs-preset-item${isActive ? " is-active" : ""}`}
                >
                  <button
                    type="button"
                    className="gs-preset-item-btn"
                    onClick={() => onApplyPreset(preset)}
                    title={presetName}
                    aria-label={presetName}
                    aria-pressed={isActive}
                  >
                    <span
                      className="gs-preset-thumb-side"
                      style={buildPresetThumbStyle(preset)}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer link to Import Palette Modal */}
      <div className="gs-presets-footer">
        <button
          type="button"
          className="gs-presets-import-link"
          onClick={() => {
            onOpenImportModal();
            onCloseDrawer?.();
          }}
        >
          <FolderInput size={13} aria-hidden="true" />
          <span>{label("presetsImportFromPalette")}</span>
        </button>
      </div>
    </aside>
  );
}
