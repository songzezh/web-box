/**
 * @file Native detail modal for a classic color palette: widened layout with fixed
 * header & metadata overview, compact tab bar integrated with the "Apply to Editor"
 * primary CTA, and independent scrollable body extending cleanly to the dialog bottom
 * (no redundant footer bar; strictly in-memory with zero persistence).
 *
 * 经典色卡详情模态框：宽屏布局、固定页头与元信息区、Tab 导航栏右侧整合「载入编辑」主按钮、独立主体滚动区顺延至弹窗底部（无冗余底栏，纯内存无持久化）。
 */
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowUpRight,
  BookmarkCheck,
  BookmarkPlus,
  Copy,
  X,
} from "lucide-react";
import { ModalWindowControls } from "../../../components/ui/ModalWindowControls";
import {
  DEFAULT_BASE_COLOR,
  formatHsl,
  formatRgb,
  getReadableTextColor,
} from "../colorMath.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type { PaletteImageColor } from "../paletteImageExporter.ts";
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

interface ClassicPaletteDetailModalProps {
  palette: ClassicPalette;
  categoryLabel: string;
  harmony: HarmonyRule;
  source?: "library" | "editor";
  initialTab?: ClassicDetailTab;
  onClose: () => void;
  onCopyColor: (value: string, format?: ColorFormat) => void;
  onCopyCssSnippet: (css: string, toastMessage: string) => void;
  onApplyPalette: (palette: ClassicPalette) => void;
  onCopyExport: (code: string, formatLabel: string) => void;
  onDownloadExport: (code: string, fileName: string, mimeType: string) => void;
  isSavedInTray?: (hex: string) => boolean;
  onSaveToTray?: (hex: string, name?: string) => void;
  onOpenInGradientStudio?: (colors: string[], paletteName?: string) => void;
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
  source = "library",
  initialTab = "swatches",
  onClose,
  onCopyColor,
  onCopyCssSnippet,
  onApplyPalette,
  onCopyExport,
  onDownloadExport,
  isSavedInTray,
  onSaveToTray,
  onOpenInGradientStudio,
}: ClassicPaletteDetailModalProps) {
  const { isZh, label } = useColorPaletteTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const targetKey = `${palette.id}:${initialTab}`;
  const [tabState, setTabState] = useState<{
    key: string;
    tab: ClassicDetailTab;
  }>(() => ({ key: targetKey, tab: initialTab }));
  const activeTab = tabState.key === targetKey ? tabState.tab : initialTab;
  const setActiveTab = (nextTab: ClassicDetailTab) => {
    setTabState({ key: targetKey, tab: nextTab });
  };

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
  }, [palette.id]);

  // Reset internal body scroll position whenever activeTab or palette changes
  useEffect(() => {
    if (bodyRef.current) {
      bodyRef.current.scrollTop = 0;
    }
  }, [activeTab, palette.id]);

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

        <div className="cp-detail-nav-row">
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

          {source !== "editor" && (
            <button
              type="button"
              className="cp-btn cp-btn-primary cp-btn-sm cp-detail-apply-btn"
              onClick={() => {
                onApplyPalette(palette);
                onClose();
              }}
            >
              <ArrowUpRight size={14} aria-hidden="true" />
              <span>{label("classicsApply")}</span>
            </button>
          )}
        </div>
      </div>

      <div ref={bodyRef} className="modal-window-body cp-detail-body">
        {activeTab === "swatches" &&
          (palette.colors.length === 0 ? (
            <p className="cp-detail-desc">
              {isZh ? "暂无色卡详情数据" : "No swatch details available."}
            </p>
          ) : (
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
                        {onSaveToTray && (
                          <button
                            type="button"
                            className={`cp-detail-copy-chip cp-detail-tray-chip${isSavedInTray?.(swatch.hex) ? " is-saved" : ""}`}
                            onClick={() =>
                              onSaveToTray(swatch.hex, swatchName || undefined)
                            }
                            aria-label={`${isSavedInTray?.(swatch.hex) ? label("traySavedBtn") : label("traySaveBtn")} ${swatch.hex}`}
                            title={
                              isSavedInTray?.(swatch.hex)
                                ? label("traySavedBtn")
                                : label("traySaveBtn")
                            }
                          >
                            {isSavedInTray?.(swatch.hex) ? (
                              <BookmarkCheck size={13} aria-hidden="true" />
                            ) : (
                              <BookmarkPlus size={13} aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          </>
        ))}

        {activeTab === "gradients" && (
          <PaletteGradientsTab
            key={`${palette.id}-gradients`}
            colors={palette.colors}
            onCopyHex={(hex) => onCopyColor(hex, "hex")}
            onCopyCssSnippet={onCopyCssSnippet}
            onOpenInGradientStudio={
              onOpenInGradientStudio
                ? () => {
                    onClose();
                    onOpenInGradientStudio(hexColors, title);
                  }
                : undefined
            }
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
            swatchDetails={swatchDetails}
            onCopyCode={onCopyExport}
            onDownloadCode={onDownloadExport}
          />
        )}
      </div>
    </dialog>
  );
}
