/**
 * @file Classic Color Palettes gallery inspired by compact color-dominant swatch cards:
 * smooth hover expansion per color, one-click HEX copy, and a bottom stats bar whose
 * title or "..." trigger opens the full palette detail modal.
 *
 * 经典配色色卡面板：采用高占比色带与底部精简信息栏设计（小圆角、响应式网格、明暗主题适配）；悬停展开色块显示高对比色值与色名，点击色块直接复制 HEX，点击底部标题或「...」打开详情模态框。
 */
import { useMemo, useState } from "react";
import {
  AlertCircle,
  MoreHorizontal,
  RotateCcw,
  Search,
  X,
} from "lucide-react";
import { getReadableTextColor } from "../colorMath.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import {
  filterClassicPalettes,
  resolveLocalizedText,
  useClassicPalettes,
} from "../paletteRepository.ts";
import type { ClassicPalette } from "../types.ts";

interface ClassicPalettesPanelProps {
  onCopyHex: (hex: string) => void;
  onOpenDetail: (palette: ClassicPalette, categoryLabel: string) => void;
}

const SKELETON_COUNT = 8;

export default function ClassicPalettesPanel({
  onCopyHex,
  onOpenDetail,
}: ClassicPalettesPanelProps) {
  const { isZh, label } = useColorPaletteTranslation();
  const { status, categories, palettes, retry } = useClassicPalettes();
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState("");

  const categoryNameMap = useMemo(
    () =>
      new Map(
        categories.map((cat) => [cat.id, resolveLocalizedText(cat.name, isZh)]),
      ),
    [categories, isZh],
  );

  const filtered = useMemo(
    () => filterClassicPalettes(palettes, category, query),
    [palettes, category, query],
  );

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { all: palettes.length };
    for (const cat of categories) {
      map[cat.id] = palettes.filter((p) => p.category === cat.id).length;
    }
    return map;
  }, [categories, palettes]);

  const resetFilters = () => {
    setCategory("all");
    setQuery("");
  };

  if (status === "loading") {
    return (
      <section
        className="cp-classics"
        aria-label={label("tabClassics")}
        aria-busy="true"
      >
        <p className="sr-only" role="status">
          {label("classicsLoading")}
        </p>
        <div className="cp-classics-grid" aria-hidden="true">
          {Array.from({ length: SKELETON_COUNT }, (_, idx) => (
            <div key={idx} className="cp-classic-card cp-classic-skeleton">
              <div className="cp-skeleton-strip" />
              <div className="cp-classic-stats">
                <span className="cp-skeleton-line cp-skeleton-title" />
                <span className="cp-skeleton-line cp-skeleton-more" />
              </div>
            </div>
          ))}
        </div>
      </section>
    );
  }

  if (status === "error") {
    return (
      <section
        className="cp-classics-empty"
        role="alert"
        aria-label={label("tabClassics")}
      >
        <AlertCircle size={24} aria-hidden="true" />
        <h3>{label("classicsLoadErrorTitle")}</h3>
        <p>{label("classicsLoadErrorBody")}</p>
        <button type="button" className="cp-btn cp-btn-primary" onClick={retry}>
          <RotateCcw size={14} aria-hidden="true" />
          <span>{label("classicsRetry")}</span>
        </button>
      </section>
    );
  }

  return (
    <section className="cp-classics" aria-label={label("tabClassics")}>
      <div className="cp-classics-controls">
        <div className="cp-search-wrap">
          <Search size={16} className="cp-search-icon" aria-hidden="true" />
          <input
            type="search"
            className="cp-search-input"
            value={query}
            placeholder={label("classicsSearchPlaceholder")}
            aria-label={label("classicsSearchPlaceholder")}
            onChange={(e) => setQuery(e.target.value)}
          />
          {query && (
            <button
              type="button"
              className="cp-search-clear"
              onClick={() => setQuery("")}
              aria-label={label("classicsSearchClear")}
              title={label("classicsSearchClear")}
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="cp-classics-filter-row">
          <div
            className="cp-category-pills"
            role="group"
            aria-label={label("tabClassics")}
          >
            <button
              type="button"
              className={`cp-pill-btn${category === "all" ? " is-active" : ""}`}
              aria-pressed={category === "all"}
              onClick={() => setCategory("all")}
            >
              <span>{label("classicsAllCategories")}</span>
              <span className="cp-pill-count">{categoryCounts.all}</span>
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={`cp-pill-btn${category === cat.id ? " is-active" : ""}`}
                aria-pressed={category === cat.id}
                onClick={() => setCategory(cat.id)}
                title={resolveLocalizedText(cat.description, isZh)}
              >
                <span>{resolveLocalizedText(cat.name, isZh)}</span>
                <span className="cp-pill-count">{categoryCounts[cat.id]}</span>
              </button>
            ))}
          </div>

          <span className="cp-classics-total">
            {label("classicsCount", { count: filtered.length })}
          </span>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="cp-classics-empty" role="status">
          <h3>{label("classicsEmptyTitle")}</h3>
          <p>{label("classicsEmptyBody")}</p>
          <button
            type="button"
            className="cp-btn cp-btn-secondary"
            onClick={resetFilters}
          >
            <RotateCcw size={14} aria-hidden="true" />
            <span>{label("classicsResetFilters")}</span>
          </button>
        </div>
      ) : (
        <div className="cp-classics-grid">
          {filtered.map((palette) => {
            const title = resolveLocalizedText(palette.name, isZh);
            const categoryLabel =
              categoryNameMap.get(palette.category) ?? palette.category;

            return (
              <article
                key={palette.id}
                className="cp-classic-card"
                data-classic-id={palette.id}
              >
                <div className="cp-classic-strip">
                  {palette.colors.map((swatch, idx) => {
                    const ink = getReadableTextColor(swatch.hex);
                    const swatchName = resolveLocalizedText(swatch.name, isZh);
                    return (
                      <button
                        key={`${palette.id}-${swatch.hex}-${idx}`}
                        type="button"
                        className="cp-classic-swatch"
                        style={{ backgroundColor: swatch.hex, color: ink }}
                        onClick={() => onCopyHex(swatch.hex)}
                        title={
                          swatchName
                            ? `${swatchName} ${swatch.hex}`
                            : label("classicsClickSwatchHint", {
                                hex: swatch.hex,
                              })
                        }
                        aria-label={
                          swatchName
                            ? `${swatchName} ${swatch.hex} — ${label("copyHex")}`
                            : `${swatch.hex} — ${label("copyHex")}`
                        }
                      >
                        <span className="cp-classic-swatch-info">
                          <span className="cp-classic-swatch-hex">
                            {swatch.hex}
                          </span>
                          {swatchName && (
                            <span className="cp-classic-swatch-name">
                              {swatchName}
                            </span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="cp-classic-stats">
                  <button
                    type="button"
                    className="cp-classic-stats-trigger"
                    onClick={() => onOpenDetail(palette, categoryLabel)}
                  >
                    <span className="cp-classic-title">{title}</span>
                    <span className="cp-classic-category-inline">
                      {categoryLabel}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="cp-classic-more-btn"
                    onClick={() => onOpenDetail(palette, categoryLabel)}
                    aria-label={`${label("classicsViewDetails")} ${title}`}
                    title={label("classicsViewDetails")}
                  >
                    <MoreHorizontal size={18} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
