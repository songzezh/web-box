/**
 * @file Paginated Glyph Map view with Unicode block filtering and search.
 * Designed for smooth performance even on 20,000+ glyph CJK fonts by paginating
 * lightweight glyph summaries and lazily parsing outlines only on inspection.
 *
 * 字形表视图：支持 Unicode 区块筛选、字符/码位/名称搜索与分页浏览（防大字库卡顿）。
 */
import { useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Info } from "lucide-react";
import type { FontDocument } from "../../../types/fontStudio";
import { formatUnicodeHex } from "../../../utils/fontStudio/glyphSvgExporter";
import { useFontStudioTranslation } from "../i18n";

interface GlyphMapViewProps {
  doc: FontDocument;
  previewTheme: "light" | "dark";
  selectedGlyphIndex: number | null;
  onSelectGlyph: (index: number) => void;
}

const PAGE_SIZE = 144;

export default function GlyphMapView({
  doc,
  previewTheme,
  selectedGlyphIndex,
  onSelectGlyph,
}: GlyphMapViewProps) {
  const { isZh, t } = useFontStudioTranslation();
  const [blockId, setBlockId] = useState("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);

  const matchedIndices = useMemo(
    () => (doc.vectorSupported ? doc.searchGlyphs(query, blockId) : []),
    [doc, query, blockId],
  );

  const totalPages = Math.max(1, Math.ceil(matchedIndices.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const pageIndices = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return matchedIndices.slice(start, start + PAGE_SIZE);
  }, [matchedIndices, safePage]);

  if (!doc.vectorSupported) {
    return (
      <div
        className="fs-stage-body fs-preview-theme"
        data-preview-theme={previewTheme}
      >
        <div className="fs-notice-box">
          <Info size={24} aria-hidden="true" />
          <div className="fs-notice-title">{t("vectorUnavailableTitle")}</div>
          <p className="fs-notice-desc">{t("vectorUnavailableDesc")}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="fs-stage-body">
      <div className="fs-glyph-filter-bar">
        <select
          className="fs-select"
          aria-label={t("allBlocks")}
          value={blockId}
          onChange={(e) => {
            setBlockId(e.target.value);
            setPage(1);
          }}
        >
          <option value="all">
            {t("allBlocks")} ({doc.metrics.glyphCount.toLocaleString()})
          </option>
          {doc.unicodeBlocks.map((block) => (
            <option key={block.id} value={block.id}>
              {isZh ? block.labelZh : block.label} ({block.count})
            </option>
          ))}
        </select>

        <input
          type="search"
          className="fs-search-input"
          aria-label={t("searchGlyphsPlaceholder")}
          placeholder={t("searchGlyphsPlaceholder")}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setPage(1);
          }}
        />

        <div className="fs-glyph-pagination">
          <span className="fs-mono">
            {t("glyphCountSummary", {
              total: matchedIndices.length.toLocaleString(),
              page: safePage,
              pages: totalPages,
            })}
          </span>
          <button
            type="button"
            className="fs-btn fs-btn--sm"
            disabled={safePage <= 1}
            aria-label={t("prevPage")}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={14} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="fs-btn fs-btn--sm"
            disabled={safePage >= totalPages}
            aria-label={t("nextPage")}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        </div>
      </div>

      <div
        className="fs-stage-scroll fs-preview-theme"
        data-preview-theme={previewTheme}
      >
        {pageIndices.length === 0 ? (
          <div className="fs-notice-box">
            <p className="fs-notice-desc">{t("noGlyphMatches")}</p>
          </div>
        ) : (
          <div className="fs-glyph-grid">
            {pageIndices.map((idx) => {
              const summary = doc.getGlyphSummaryAt(idx);
              if (!summary) return null;
              const isSelected = selectedGlyphIndex === idx;
              const hex = formatUnicodeHex(summary.unicode);
              return (
                <button
                  key={idx}
                  type="button"
                  className={`fs-glyph-cell${isSelected ? " is-selected" : ""}`}
                  title={`${summary.name} · ${hex} · GID ${idx}`}
                  onClick={() => onSelectGlyph(idx)}
                >
                  <span
                    className="fs-glyph-char"
                    style={{
                      fontFamily: `"${doc.runtimeFamilyName}", sans-serif`,
                    }}
                  >
                    {summary.char || "·"}
                  </span>
                  <span className="fs-glyph-code">{hex}</span>
                  <span className="fs-glyph-name">{summary.name}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
