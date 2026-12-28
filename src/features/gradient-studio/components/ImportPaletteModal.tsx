/**
 * @file Fixed-dimension Zero Layout Shift "Import Palette" modal for Gradient Studio.
 * Obeys DESIGN.md modal standard (modal-window-fixed, flex internal scroll,
 * scrollbar-gutter: stable, scrollTop = 0 on tab switch).
 * Provides 3 tabs: Classic Palettes JSON Library, Saved & Tray, and Recent Palette Board.
 *
 * 渐变实验室「导入配色」固定尺寸弹窗：支持经典色卡库、我的收藏/单色暂存条与最近配色画板三个分组，零布局抖动。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Search, Star, X } from "lucide-react";
import { ModalWindowControls } from "../../../components/ui/ModalWindowControls";
import {
  toggleFavoritePalette,
  useColorBridge,
} from "../../color-palette/colorBridge.ts";
import {
  filterClassicPalettes,
  resolveLocalizedText,
  useClassicPalettes,
} from "../../color-palette/paletteRepository.ts";
import type {
  ClassicPalette,
  SavedSingleColor,
} from "../../color-palette/types.ts";
import { useGradientStudioTranslation } from "../i18n.ts";

type ImportTab = "classics" | "favorites" | "recent";

export interface ImportPaletteModalProps {
  trayColors: readonly SavedSingleColor[];
  onClose: () => void;
  onApplyColors: (colors: string[], paletteName?: string) => void;
  onOpenColorPalette: () => void;
}

export default function ImportPaletteModal({
  trayColors,
  onClose,
  onApplyColors,
  onOpenColorPalette,
}: ImportPaletteModalProps) {
  const { isZh, label } = useGradientStudioTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  const [activeTab, setActiveTab] = useState<ImportTab>("classics");
  const [categoryId, setCategoryId] = useState<string>("all");
  const [query, setQuery] = useState<string>("");

  const { categories, palettes } = useClassicPalettes();
  const { recentPalette, favoritePalettes } = useColorBridge();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousOverflow = document.body.style.overflow;
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previousOverflow;
      if (typeof dialog.close === "function" && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    };
  }, []);

  // Reset internal scroll position on tab switch
  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [activeTab]);

  const filteredClassics = useMemo(
    () => filterClassicPalettes(palettes, categoryId, query),
    [palettes, categoryId, query],
  );

  const favoriteIdSet = useMemo(
    () => new Set(favoritePalettes.map((p) => p.id)),
    [favoritePalettes],
  );

  const handleApplyClassic = (palette: ClassicPalette) => {
    const name = resolveLocalizedText(palette.name, isZh);
    onApplyColors(
      palette.colors.map((c) => c.hex),
      name,
    );
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal-window modal-window-fixed gs-import-dialog"
      aria-labelledby="gs-import-modal-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target !== e.currentTarget) return;
        const bounds = e.currentTarget.getBoundingClientRect();
        if (
          e.clientX < bounds.left ||
          e.clientX > bounds.right ||
          e.clientY < bounds.top ||
          e.clientY > bounds.bottom
        ) {
          onClose();
        }
      }}
    >
      <div className="modal-window-header">
        <ModalWindowControls />
        <h2 id="gs-import-modal-title">{label("importModalTitle")}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={label("importModalClose")}
          title={label("importModalClose")}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="modal-window-subheader gs-import-subheader">
        <div
          className="gs-import-tabs"
          role="tablist"
          aria-label={label("importModalTitle")}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "classics"}
            className={`gs-import-tab${activeTab === "classics" ? " is-active" : ""}`}
            onClick={() => setActiveTab("classics")}
          >
            {label("importTabClassics")} ({palettes.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "favorites"}
            className={`gs-import-tab${activeTab === "favorites" ? " is-active" : ""}`}
            onClick={() => setActiveTab("favorites")}
          >
            {label("importTabFavorites")} (
            {favoritePalettes.length + (trayColors.length >= 2 ? 1 : 0)})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "recent"}
            className={`gs-import-tab${activeTab === "recent" ? " is-active" : ""}`}
            onClick={() => setActiveTab("recent")}
          >
            {label("importTabRecent")}
          </button>
        </div>

        {activeTab === "classics" && (
          <div className="gs-import-filter-bar">
            <div className="gs-search-box">
              <Search size={14} aria-hidden="true" />
              <input
                type="search"
                className="gs-search-input"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={label("importSearchPlaceholder")}
                aria-label={label("importSearchPlaceholder")}
              />
            </div>
            <div className="gs-category-pills">
              <button
                type="button"
                className={`gs-cat-pill${categoryId === "all" ? " is-active" : ""}`}
                onClick={() => setCategoryId("all")}
              >
                {label("importAllCategories")}
              </button>
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  className={`gs-cat-pill${categoryId === cat.id ? " is-active" : ""}`}
                  onClick={() => setCategoryId(cat.id)}
                >
                  {resolveLocalizedText(cat.name, isZh)}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <div ref={bodyRef} className="modal-window-body gs-import-body">
        {activeTab === "classics" &&
          (filteredClassics.length === 0 ? (
            <div className="gs-empty-box">
              <p className="gs-muted-note">
                {isZh ? "未找到匹配的经典色卡" : "No matching palettes found."}
              </p>
            </div>
          ) : (
            <div className="gs-palette-grid">
            {filteredClassics.map((palette) => {
              const name = resolveLocalizedText(palette.name, isZh);
              const isStarred = favoriteIdSet.has(palette.id);
              return (
                <div key={palette.id} className="gs-palette-card">
                  <button
                    type="button"
                    className="gs-palette-strip"
                    onClick={() => handleApplyClassic(palette)}
                    aria-label={`${label("importApplyBtn")} ${name}`}
                  >
                    {palette.colors.map((c, idx) => (
                      <span
                        key={`${palette.id}-${c.hex}-${idx}`}
                        className="gs-palette-strip-cell"
                        style={{ backgroundColor: c.hex }}
                      />
                    ))}
                  </button>
                  <div className="gs-palette-card-foot">
                    <span className="gs-palette-card-name">{name}</span>
                    <div className="gs-palette-card-actions">
                      <button
                        type="button"
                        className={`gs-icon-btn${isStarred ? " is-starred" : ""}`}
                        onClick={() => toggleFavoritePalette(palette)}
                        aria-label={
                          isStarred
                            ? label("importUnstarPalette")
                            : label("importStarPalette")
                        }
                        title={
                          isStarred
                            ? label("importUnstarPalette")
                            : label("importStarPalette")
                        }
                      >
                        <Star
                          size={14}
                          fill={isStarred ? "currentColor" : "none"}
                          aria-hidden="true"
                        />
                      </button>
                      <button
                        type="button"
                        className="gs-mini-btn"
                        onClick={() => handleApplyClassic(palette)}
                      >
                        {label("importApplyBtn")}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}

        {activeTab === "favorites" && (
          <div className="gs-favorites-stack">
            <section className="gs-import-block">
              <div className="gs-section-head">
                <h3 className="gs-section-title">
                  {label("importTraySection")} ({trayColors.length})
                </h3>
                {trayColors.length >= 2 && (
                  <button
                    type="button"
                    className="gs-mini-btn is-primary"
                    onClick={() => {
                      onApplyColors(
                        trayColors.map((c) => c.hex),
                        label("importTraySection"),
                      );
                      onClose();
                    }}
                  >
                    {label("importTrayApply", { count: trayColors.length })}
                  </button>
                )}
              </div>
              {trayColors.length === 0 ? (
                <p className="gs-muted-note">{label("importTrayNeedMore")}</p>
              ) : (
                <div className="gs-palette-strip is-static">
                  {trayColors.map((c) => (
                    <span
                      key={c.id}
                      className="gs-palette-strip-cell"
                      style={{ backgroundColor: c.hex }}
                      title={c.hex}
                    />
                  ))}
                </div>
              )}
            </section>

            <section className="gs-import-block">
              <h3 className="gs-section-title">
                {label("importFavoritesSection")} ({favoritePalettes.length})
              </h3>
              {favoritePalettes.length === 0 ? (
                <p className="gs-muted-note">{label("importEmptyFavorites")}</p>
              ) : (
                <div className="gs-palette-grid">
                  {favoritePalettes.map((palette) => {
                    const name = resolveLocalizedText(palette.name, isZh);
                    return (
                      <div key={palette.id} className="gs-palette-card">
                        <button
                          type="button"
                          className="gs-palette-strip"
                          onClick={() => handleApplyClassic(palette)}
                        >
                          {palette.colors.map((c, idx) => (
                            <span
                              key={`${palette.id}-fav-${c.hex}-${idx}`}
                              className="gs-palette-strip-cell"
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                        </button>
                        <div className="gs-palette-card-foot">
                          <span className="gs-palette-card-name">{name}</span>
                          <div className="gs-palette-card-actions">
                            <button
                              type="button"
                              className="gs-icon-btn is-starred"
                              onClick={() => toggleFavoritePalette(palette)}
                              aria-label={label("importUnstarPalette")}
                            >
                              <Star
                                size={14}
                                fill="currentColor"
                                aria-hidden="true"
                              />
                            </button>
                            <button
                              type="button"
                              className="gs-mini-btn"
                              onClick={() => handleApplyClassic(palette)}
                            >
                              {label("importApplyBtn")}
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}

        {activeTab === "recent" && (
          <div className="gs-recent-panel">
            {recentPalette && recentPalette.colors.length >= 2 ? (
              <div className="gs-palette-card">
                <button
                  type="button"
                  className="gs-palette-strip is-tall"
                  onClick={() => {
                    onApplyColors(
                      recentPalette.colors,
                      recentPalette.name || label("importTabRecent"),
                    );
                    onClose();
                  }}
                >
                  {recentPalette.colors.map((hex, idx) => (
                    <span
                      key={`${hex}-${idx}`}
                      className="gs-palette-strip-cell"
                      style={{ backgroundColor: hex }}
                      title={hex}
                    />
                  ))}
                </button>
                <div className="gs-palette-card-foot">
                  <span className="gs-palette-card-name">
                    {recentPalette.name || label("importTabRecent")} (
                    {recentPalette.colors.length})
                  </span>
                  <button
                    type="button"
                    className="gs-mini-btn is-primary"
                    onClick={() => {
                      onApplyColors(
                        recentPalette.colors,
                        recentPalette.name || label("importTabRecent"),
                      );
                      onClose();
                    }}
                  >
                    {label("importApplyBtn")}
                  </button>
                </div>
              </div>
            ) : (
              <div className="gs-empty-box">
                <p className="gs-muted-note">{label("importEmptyRecent")}</p>
                <button
                  type="button"
                  className="gs-secondary-btn"
                  onClick={() => {
                    onClose();
                    onOpenColorPalette();
                  }}
                >
                  <span>{label("importOpenColorPalette")}</span>
                  <ArrowUpRight size={14} aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
}
