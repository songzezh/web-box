/**
 * @file Upgraded native detail modal for a classic color palette: widened layout with
 * fixed header, metadata overview, 4 grouped tabs (Color Values, Gradients & Transitions,
 * Pairings & UI Preview, Export), independent scrollable body, and sticky action footer.
 *
 * 经典色卡详情模态框：支持宽屏布局、固定页头与常驻底部操作栏、独立主体滚动，并提供「色值详情 / 过渡与渐变 / 组合与预览 / 导出代码」四组 Tab 切换（严格纯内存无持久化）。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { ArrowUpRight, Code2, Copy, Image as ImageIcon, X } from "lucide-react";
import { ModalWindowControls } from "../../../components/ui/ModalWindowControls";
import {
  DEFAULT_BASE_COLOR,
  formatHsl,
  formatRgb,
  getReadableTextColor,
} from "../colorMath.ts";
import { formatPaletteExport } from "../exporters.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type {
  PaletteImageColor,
  PaletteImageInput,
} from "../paletteImageExporter.ts";
import { resolveLocalizedText } from "../paletteRepository.ts";
import type {
  ClassicDetailTab,
  ClassicPalette,
  ColorFormat,
  HarmonyRule,
} from "../types.ts";
import ExportPanel from "./ExportPanel.tsx";
import PaletteCombinationPreviewTab from "./PaletteCombinationPreviewTab.tsx";
import PaletteGradientsTab from "./PaletteGradientsTab.tsx";
import PaletteImageExportCard from "./PaletteImageExportCard.tsx";

interface ClassicPaletteDetailModalProps {
  palette: ClassicPalette;
  categoryLabel: string;
  harmony: HarmonyRule;
  onClose: () => void;
  onCopyColor: (value: string, format?: ColorFormat) => void;
  onCopyCssSnippet: (css: string, toastMessage: string) => void;
  onApplyPalette: (palette: ClassicPalette) => void;
  onCopyExport: (code: string, formatLabel: string) => void;
  onDownloadExport: (code: string, fileName: string, mimeType: string) => void;
}

const DETAIL_TABS: readonly {
  id: ClassicDetailTab;
  labelKey:
    | "detailTabSwatches"
    | "detailTabGradients"
    | "detailTabPreview"
    | "detailTabExport";
}[] = [
  { id: "swatches", labelKey: "detailTabSwatches" },
  { id: "gradients", labelKey: "detailTabGradients" },
  { id: "preview", labelKey: "detailTabPreview" },
  { id: "export", labelKey: "detailTabExport" },
];

export default function ClassicPaletteDetailModal({
  palette,
  categoryLabel,
  harmony,
  onClose,
  onCopyColor,
  onCopyCssSnippet,
  onApplyPalette,
  onCopyExport,
  onDownloadExport,
}: ClassicPaletteDetailModalProps) {
  const { isZh, label } = useColorPaletteTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [activeTab, setActiveTab] = useState<ClassicDetailTab>("swatches");
  const [showImagePopover, setShowImagePopover] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (typeof dialog.showModal === "function") {
      if (!dialog.open) dialog.showModal();
    } else {
      dialog.setAttribute("open", "");
    }
    return () => {
      if (typeof dialog.close === "function" && dialog.open) {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    };
  }, [palette.id]);

  const title = resolveLocalizedText(palette.name, isZh);
  const description = resolveLocalizedText(palette.description, isZh);
  const hexColors = palette.colors.map((c) => c.hex.toUpperCase());

  const swatchDetails = useMemo<PaletteImageColor[]>(
    () =>
      palette.colors.map((c) => ({
        hex: c.hex.toUpperCase(),
        name: resolveLocalizedText(c.name, isZh) || undefined,
      })),
    [palette.colors, isZh],
  );

  const imageInput = useMemo<PaletteImageInput>(
    () => ({
      id: palette.id,
      name: title,
      categoryLabel,
      description,
      colors: swatchDetails,
      countLabel: label("imageExportCountLabel", {
        count: swatchDetails.length,
      }),
      brandLabel: "Web Toolbox · Color Palette",
    }),
    [palette.id, title, categoryLabel, description, swatchDetails, label],
  );

  const handleQuickCopyCssVars = () => {
    const css = formatPaletteExport(
      {
        name: title,
        harmony,
        baseColor: hexColors[0] ?? DEFAULT_BASE_COLOR,
        colors: hexColors,
      },
      "css",
    );
    onCopyExport(css, label("export.css"));
  };

  return (
    <dialog
      ref={dialogRef}
      className="modal-window cp-detail-dialog"
      aria-labelledby="cp-detail-dialog-title"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="modal-window-header">
        <ModalWindowControls />
        <h2 id="cp-detail-dialog-title">{title}</h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={label("classicsCloseDialog")}
          title={label("classicsCloseDialog")}
        >
          <X size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="cp-detail-subheader">
        <div className="cp-detail-meta">
          <div className="cp-detail-meta-top">
            <span className="cp-classic-category-tag">{categoryLabel}</span>
            {palette.source && (
              <span className="cp-detail-source">
                {label("classicsSourceLabel")}：{palette.source}
              </span>
            )}
          </div>
          <p className="cp-detail-desc">{description}</p>
          <div className="cp-detail-tags">
            {palette.tags.map((tag) => (
              <span key={tag} className="cp-detail-tag">
                #{tag}
              </span>
            ))}
          </div>
        </div>

        <div className="cp-detail-tabs" role="tablist" aria-label={title}>
          {DETAIL_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`cp-tab${activeTab === tab.id ? " is-active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
            >
              {label(tab.labelKey)}
            </button>
          ))}
        </div>
      </div>

      <div className="modal-window-body cp-detail-body">
        {activeTab === "swatches" && (
          <>
            <div className="cp-detail-hero-strip">
              {palette.colors.map((swatch, idx) => {
                const ink = getReadableTextColor(swatch.hex);
                const swatchName = resolveLocalizedText(swatch.name, isZh);
                return (
                  <button
                    key={`${palette.id}-hero-${swatch.hex}-${idx}`}
                    type="button"
                    className="cp-detail-hero-swatch"
                    style={{ backgroundColor: swatch.hex, color: ink }}
                    onClick={() => onCopyColor(swatch.hex, "hex")}
                    aria-label={`${swatchName ? `${swatchName} ` : ""}${swatch.hex} — ${label("copyHex")}`}
                  >
                    <span className="cp-detail-hero-label">
                      {swatchName && <strong>{swatchName}</strong>}
                      <span className="cp-mono">{swatch.hex}</span>
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="cp-detail-swatches">
              <h3 className="cp-sub-heading">
                {label("classicsSwatchesHeading")}
              </h3>
              <ul className="cp-detail-swatch-list">
                {palette.colors.map((swatch, idx) => {
                  const swatchName = resolveLocalizedText(swatch.name, isZh);
                  const rgb = formatRgb(swatch.hex);
                  const hsl = formatHsl(swatch.hex);
                  return (
                    <li
                      key={`${palette.id}-row-${swatch.hex}-${idx}`}
                      className="cp-detail-swatch-row"
                    >
                      <div className="cp-detail-swatch-id">
                        <span
                          className="cp-detail-dot"
                          style={{ backgroundColor: swatch.hex }}
                          aria-hidden="true"
                        />
                        <span className="cp-detail-swatch-title">
                          {swatchName || `#${idx + 1}`}
                        </span>
                      </div>
                      <div className="cp-detail-swatch-copies">
                        <button
                          type="button"
                          className="cp-detail-copy-chip cp-mono"
                          onClick={() => onCopyColor(swatch.hex, "hex")}
                        >
                          <span>{swatch.hex}</span>
                          <Copy size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="cp-detail-copy-chip cp-mono"
                          onClick={() => onCopyColor(rgb, "rgb")}
                        >
                          <span>{rgb}</span>
                          <Copy size={12} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="cp-detail-copy-chip cp-mono"
                          onClick={() => onCopyColor(hsl, "hsl")}
                        >
                          <span>{hsl}</span>
                          <Copy size={12} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </>
        )}

        {activeTab === "gradients" && (
          <PaletteGradientsTab
            key={`${palette.id}-gradients`}
            colors={palette.colors}
            onCopyHex={(hex) => onCopyColor(hex, "hex")}
            onCopyCssSnippet={onCopyCssSnippet}
          />
        )}

        {activeTab === "preview" && (
          <PaletteCombinationPreviewTab
            key={`${palette.id}-preview`}
            colors={palette.colors}
            onCopyCssSnippet={onCopyCssSnippet}
          />
        )}

        {activeTab === "export" && (
          <ExportPanel
            colors={hexColors}
            harmony={harmony}
            baseColor={hexColors[0] ?? DEFAULT_BASE_COLOR}
            paletteId={palette.id}
            paletteName={title}
            categoryLabel={categoryLabel}
            description={description}
            swatchDetails={swatchDetails}
            onCopyCode={onCopyExport}
            onDownloadCode={onDownloadExport}
          />
        )}
      </div>

      <footer className="cp-detail-footer">
        <button
          type="button"
          className="cp-btn cp-btn-primary"
          onClick={() => {
            onApplyPalette(palette);
            onClose();
          }}
        >
          <ArrowUpRight size={15} aria-hidden="true" />
          <span>{label("classicsApply")}</span>
        </button>
        <div className="cp-detail-footer-secondary">
          <div className="cp-detail-img-popover-anchor">
            <button
              type="button"
              className={`cp-btn cp-btn-secondary${showImagePopover ? " is-active-btn" : ""}`}
              aria-expanded={showImagePopover}
              onClick={() => setShowImagePopover((prev) => !prev)}
            >
              <ImageIcon size={14} aria-hidden="true" />
              <span>{label("imageExportBtn")}</span>
            </button>
            {showImagePopover && (
              <div
                className="cp-detail-img-popover"
                role="region"
                aria-label={label("imageExportTitle")}
              >
                <div className="cp-detail-img-popover-head">
                  <span className="cp-detail-img-popover-title">
                    {label("imageExportTitle")}
                  </span>
                  <button
                    type="button"
                    className="cp-icon-mini-btn"
                    onClick={() => setShowImagePopover(false)}
                    aria-label={label("classicsCloseDialog")}
                  >
                    <X size={13} aria-hidden="true" />
                  </button>
                </div>
                <PaletteImageExportCard
                  imageInput={imageInput}
                  compact
                />
              </div>
            )}
          </div>
          <button
            type="button"
            className="cp-btn cp-btn-secondary"
            onClick={handleQuickCopyCssVars}
          >
            <Copy size={14} aria-hidden="true" />
            <span>{label("classicsCopyCss")}</span>
          </button>
          <button
            type="button"
            className={`cp-btn cp-btn-secondary${activeTab === "export" ? " is-active-btn" : ""}`}
            onClick={() => {
              setShowImagePopover(false);
              setActiveTab("export");
            }}
          >
            <Code2 size={14} aria-hidden="true" />
            <span>{label("detailQuickExportBtn")}</span>
          </button>
        </div>
      </footer>
    </dialog>
  );
}
