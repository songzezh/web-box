/**
 * @file Native detail modal for a classic color palette: shows full metadata, tags,
 * source attribution, per-swatch HEX/RGB/HSL copy actions, apply-to-editor, and
 * multi-format export.
 *
 * 经典色卡详情模态框：展示完整元信息、出处与标签、逐色块 HEX/RGB/HSL 一键复制、载入主画板编辑及多格式代码导出（纯内存，不持久化）。
 */
import { useEffect, useRef } from "react";
import { ArrowUpRight, Copy, X } from "lucide-react";
import { ModalWindowControls } from "../../../components/ui/ModalWindowControls";
import {
  DEFAULT_BASE_COLOR,
  formatHsl,
  formatRgb,
  getReadableTextColor,
} from "../colorMath.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import { resolveLocalizedText } from "../paletteRepository.ts";
import type { ClassicPalette, ColorFormat, HarmonyRule } from "../types.ts";
import ExportPanel from "./ExportPanel.tsx";

interface ClassicPaletteDetailModalProps {
  palette: ClassicPalette;
  categoryLabel: string;
  harmony: HarmonyRule;
  onClose: () => void;
  onCopyColor: (value: string, format?: ColorFormat) => void;
  onApplyPalette: (palette: ClassicPalette) => void;
  onCopyExport: (code: string, formatLabel: string) => void;
  onDownloadExport: (code: string, fileName: string, mimeType: string) => void;
}

export default function ClassicPaletteDetailModal({
  palette,
  categoryLabel,
  harmony,
  onClose,
  onCopyColor,
  onApplyPalette,
  onCopyExport,
  onDownloadExport,
}: ClassicPaletteDetailModalProps) {
  const { isZh, label } = useColorPaletteTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);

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

      <div className="modal-window-body cp-detail-body">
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
          <div className="cp-detail-primary-actions">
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
          </div>
        </div>

        <div className="cp-detail-swatches">
          <h3 className="cp-sub-heading">{label("classicsSwatchesHeading")}</h3>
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

        <ExportPanel
          colors={hexColors}
          harmony={harmony}
          baseColor={hexColors[0] ?? DEFAULT_BASE_COLOR}
          paletteName={title}
          onCopyCode={onCopyExport}
          onDownloadCode={onDownloadExport}
        />
      </div>
    </dialog>
  );
}
