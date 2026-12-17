/**
 * @file Right fixed-width independently scrollable Gradient Presets & Favorites sidebar.
 * Displays all curated presets (Basic, Mesh, Aurora, Liquid, Halo, etc.) and session-saved
 * favorites (strictly in-memory, zero localStorage), with search, mode category filter,
 * prev/next/random quick navigation, and a footer link to Import Palette Modal.
 *
 * 渐变实验室右边栏（预设与收藏组合库）：支持预设库/我的收藏分组切换、关键词检索、模式分类筛选、上下/随机快捷切换、收藏当前渐变及呼出配色工具色卡导入弹窗（纯内存零持久化）。
 */
import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  FolderInput,
  Heart,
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
  customFavorites: readonly GradientPreset[];
  favoriteIds: ReadonlySet<string>;
  activePresetId: string;
  onApplyPreset: (preset: GradientPreset) => void;
  onToggleFavorite: (id: string) => void;
  onSaveCurrentAsFavorite: () => void;
  onRandomPreset: () => void;
  onOpenImportModal: () => void;
  isDrawer?: boolean;
  onCloseDrawer?: () => void;
}

type LibraryTab = "all" | "favorites";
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
  customFavorites,
  favoriteIds,
  activePresetId,
  onApplyPreset,
  onToggleFavorite,
  onSaveCurrentAsFavorite,
  onRandomPreset,
  onOpenImportModal,
  isDrawer = false,
  onCloseDrawer,
}: GradientPresetsSidebarProps) {
  const { isZh, label } = useGradientStudioTranslation();
  const [libraryTab, setLibraryTab] = useState<LibraryTab>("all");
  const [query, setQuery] = useState("");
  const [modeFilter, setModeFilter] = useState<ModeFilter>("all");

  const favoritePresets = useMemo(() => {
    const builtInFavs = presets.filter((p) => favoriteIds.has(p.id));
    return [...customFavorites, ...builtInFavs];
  }, [presets, customFavorites, favoriteIds]);

  const sourceList = libraryTab === "favorites" ? favoritePresets : presets;

  const filteredList = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sourceList.filter((preset) => {
      if (modeFilter !== "all" && preset.mode !== modeFilter) return false;
      if (!q) return true;
      const zhName = preset.name.zh.toLowerCase();
      const enName = preset.name.en.toLowerCase();
      const hexMatch = preset.stops.some((s) =>
        s.color.toLowerCase().includes(q),
      );
      return (
        zhName.includes(q) ||
        enName.includes(q) ||
        preset.id.toLowerCase().includes(q) ||
        preset.mode.includes(q) ||
        hexMatch
      );
    });
  }, [sourceList, modeFilter, query]);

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
      {/* Header: Group Tabs + Search + Filter + Quick Nav */}
      <div className="gs-presets-header">
        <div className="gs-presets-top-row">
          <div className="gs-left-tabs gs-presets-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={libraryTab === "all"}
              className={`gs-left-tab${libraryTab === "all" ? " is-active" : ""}`}
              onClick={() => setLibraryTab("all")}
            >
              <span>{label("presetsTabAll")}</span>
              <span className="gs-count-badge">{presets.length}</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={libraryTab === "favorites"}
              className={`gs-left-tab${libraryTab === "favorites" ? " is-active" : ""}`}
              onClick={() => setLibraryTab("favorites")}
            >
              <span>{label("presetsTabFavs")}</span>
              <span className="gs-count-badge">{favoritePresets.length}</span>
            </button>
          </div>
          {isDrawer && onCloseDrawer && (
            <button
              type="button"
              className="gs-icon-btn"
              onClick={onCloseDrawer}
              aria-label={label("cancelRecording")}
            >
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Search + Category filter */}
        <div className="gs-presets-filter-row">
          <div className="gs-presets-search-wrap">
            <Search
              size={12}
              className="gs-presets-search-icon"
              aria-hidden="true"
            />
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

        {/* Quick Prev / Next / Random / Save Current */}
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
          <div className="gs-head-actions">
            <span className="gs-count-badge gs-mono">
              {filteredList.length}
            </span>
            <button
              type="button"
              className="gs-mini-btn"
              onClick={onSaveCurrentAsFavorite}
              title={label("presetsSaveCurrent")}
            >
              <Heart size={11} aria-hidden="true" />
              <span>{label("presetsSaveCurrent")}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Scrollable Preset Thumbnail Grid */}
      <div className="gs-presets-scroll">
        {filteredList.length === 0 ? (
          <p className="gs-presets-empty">
            {libraryTab === "favorites" && favoritePresets.length === 0
              ? label("presetsEmptyFavs")
              : label("presetsEmptySearch")}
          </p>
        ) : (
          <div className="gs-presets-grid-side">
            {filteredList.map((preset) => {
              const presetName = isZh ? preset.name.zh : preset.name.en;
              const isActive = preset.id === activePresetId;
              const isFav =
                favoriteIds.has(preset.id) ||
                customFavorites.some((f) => f.id === preset.id);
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
                  <button
                    type="button"
                    className={`gs-preset-fav-btn${isFav ? " is-fav" : ""}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleFavorite(preset.id);
                    }}
                    aria-label={
                      isFav
                        ? label("presetsRemovedFavToast")
                        : label("presetsAddedFavToast")
                    }
                    aria-pressed={isFav}
                  >
                    <Heart
                      size={12}
                      fill={isFav ? "currentColor" : "none"}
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
