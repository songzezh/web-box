/**
 * @file Classic Color Palettes gallery backed by the JSON palette repository, featuring
 * loading skeletons, error retry, category filtering, fuzzy search, swatch hover copy,
 * apply-to-editor, and quick export actions.
 *
 * 经典配色色卡面板：通过数据访问层读取 JSON 色卡目录，支持加载骨架屏、失败重试、动态分类筛选、关键词模糊搜索、色块悬停复制、一键载入主画板与快捷导出。
 */
import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowUpRight,
  Code2,
  Copy,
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
  onApplyPalette: (palette: ClassicPalette) => void;
  onCopyCss: (palette: ClassicPalette) => void;
  onOpenExport: (palette: ClassicPalette) => void;
}

const SKELETON_COUNT = 6;

export default function ClassicPalettesPanel({
  onCopyHex,
  onApplyPalette,
  onCopyCss,
  onOpenExport,
}: ClassicPalettesPanelProps) {
  const { isZh, label } = useColorPaletteTranslation();
  const { status, categories, palettes, retry } = useClassicPalettes();
  const [category, setCategory] = useState<string>("all");
  const [query, setQuery] = useState("");

  const categoryNameMap = useMemo(
    () =>
      new Map(
        categories.map((cat) => [
          cat.id,
          resolveLocalizedText(cat.name, isZh),
        ]),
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
              <div className="cp-classic-body">
                <div className="cp-skeleton-line cp-skeleton-title" />
                <div className="cp-skeleton-line cp-skeleton-desc" />
                <div className="cp-skeleton-line cp-skeleton-actions" />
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
        <button
          type="button"
          className="cp-btn cp-btn-primary"
          onClick={retry}
        >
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
            const description = resolveLocalizedText(palette.description, isZh);
            const categoryLabel =
              categoryNameMap.get(palette.category) ?? palette.category;
            const visibleTags = palette.tags.slice(0, 3);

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
                          {swatchName && (
                            <span className="cp-classic-swatch-name">
                              {swatchName}
                            </span>
                          )}
                          <span className="cp-classic-swatch-hex">
                            {swatch.hex}
                          </span>
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="cp-classic-body">
                  <div className="cp-classic-head">
                    <h3 className="cp-classic-title">{title}</h3>
                    <span className="cp-classic-category-tag">
                      {categoryLabel}
                    </span>
                  </div>

                  <p className="cp-classic-desc">{description}</p>

                  {palette.source && (
                    <p className="cp-classic-source">{palette.source}</p>
                  )}

                  <div className="cp-classic-tags" aria-hidden="true">
                    {visibleTags.map((tag) => (
                      <span key={tag} className="cp-classic-tag">
                        #{tag}
                      </span>
                    ))}
                  </div>

                  <div className="cp-classic-actions">
                    <button
                      type="button"
                      className="cp-btn cp-btn-primary cp-btn-sm"
                      onClick={() => onApplyPalette(palette)}
                    >
                      <ArrowUpRight size={14} aria-hidden="true" />
                      <span>{label("classicsApply")}</span>
                    </button>
                    <button
                      type="button"
                      className="cp-btn cp-btn-secondary cp-btn-sm"
                      onClick={() => onCopyCss(palette)}
                    >
                      <Copy size={13} aria-hidden="true" />
                      <span>{label("classicsCopyCss")}</span>
                    </button>
                    <button
                      type="button"
                      className="cp-btn cp-btn-secondary cp-btn-sm"
                      onClick={() => onOpenExport(palette)}
                      aria-label={`${label("classicsQuickExport")} ${title}`}
                    >
                      <Code2 size={13} aria-hidden="true" />
                      <span>{label("classicsQuickExport")}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
