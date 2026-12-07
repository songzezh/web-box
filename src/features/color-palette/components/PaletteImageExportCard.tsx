/**
 * @file Compact reusable PNG image export preview & controls card powered by native
 * Canvas 2D rendering (zero DOM-screenshot libraries). Supports both "Standard Card"
 * and "Primary BG" layouts with live thumbnail preview, primary color dot picker,
 * light/dark canvas toggle, RGB/HSL detail toggle, PNG download, and image copy.
 *
 * 可复用的高清色卡图片预览与导出卡片：基于原生 Canvas 2D 实时渲染缩略图，支持「标准信息卡 / 主色背景」版式切换、动态背景主色点选、亮/暗画布切换、RGB/HSL 详略开关、下载 PNG 与复制图片。
 */
import { useMemo, useState } from "react";
import {
  Copy,
  Download,
  Image as ImageIcon,
  LayoutTemplate,
  Moon,
  Palette,
  Sun,
} from "lucide-react";
import { toast } from "sonner";
import { useTheme } from "../../../hooks/useTheme";
import { useColorPaletteTranslation } from "../i18n.ts";
import {
  clampPrimaryColorIndex,
  copyPaletteImageToClipboard,
  downloadPaletteImage,
  renderPaletteToDataUrl,
  type PaletteImageInput,
  type PaletteImageLayoutMode,
  type PaletteImageOptions,
  type PaletteImageTheme,
} from "../paletteImageExporter.ts";

interface PaletteImageExportCardProps {
  imageInput: PaletteImageInput;
  compact?: boolean;
  onExportDone?: () => void;
}

export default function PaletteImageExportCard({
  imageInput,
  compact = false,
  onExportDone,
}: PaletteImageExportCardProps) {
  const { label } = useColorPaletteTranslation();
  const { resolvedTheme } = useTheme();
  const [layoutMode, setLayoutMode] =
    useState<PaletteImageLayoutMode>("standard");
  const [primaryColorIndex, setPrimaryColorIndex] = useState(0);
  const [themeOverride, setThemeOverride] = useState<PaletteImageTheme | null>(
    null,
  );
  const [showDetails, setShowDetails] = useState(true);
  const [busyAction, setBusyAction] = useState<"download" | "copy" | null>(
    null,
  );

  const activeTheme: PaletteImageTheme =
    themeOverride ?? (resolvedTheme === "dark" ? "dark" : "light");
  const safePrimaryIndex = clampPrimaryColorIndex(
    primaryColorIndex,
    imageInput.colors.length,
  );

  const enrichedInput = useMemo<PaletteImageInput>(
    () => ({
      ...imageInput,
      primaryBadgeLabel:
        imageInput.primaryBadgeLabel ?? label("imageExportPrimaryBadge"),
    }),
    [imageInput, label],
  );

  const buildExportOptions = (scale: number): PaletteImageOptions => ({
    layout: layoutMode,
    primaryColorIndex: safePrimaryIndex,
    theme: activeTheme,
    showDetails,
    scale,
  });

  const previewDataUrl = useMemo(() => {
    try {
      return renderPaletteToDataUrl(enrichedInput, {
        layout: layoutMode,
        primaryColorIndex: safePrimaryIndex,
        theme: activeTheme,
        showDetails,
        scale: 1.5,
      });
    } catch {
      return null;
    }
  }, [enrichedInput, layoutMode, safePrimaryIndex, activeTheme, showDetails]);

  const handleDownloadPng = async () => {
    setBusyAction("download");
    try {
      const fileName = await downloadPaletteImage(
        enrichedInput,
        buildExportOptions(2),
      );
      toast.success(label("imageExportDownloaded", { fileName }));
      onExportDone?.();
    } catch {
      toast.error(label("imageExportFailed"));
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyImage = async () => {
    setBusyAction("copy");
    try {
      const result = await copyPaletteImageToClipboard(
        enrichedInput,
        buildExportOptions(2),
      );
      if (result === "copied") {
        toast.success(label("imageExportCopied"));
        onExportDone?.();
      } else if (result === "unsupported") {
        toast.error(label("imageExportCopyUnsupported"));
      } else {
        toast.error(label("imageExportFailed"));
      }
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div
      className={`cp-img-export${compact ? " is-compact" : ""}`}
      aria-label={label("imageExportTitle")}
    >
      <div className="cp-img-export-preview">
        {previewDataUrl ? (
          <img
            src={previewDataUrl}
            alt={label("imageExportPreviewAlt", { name: enrichedInput.name })}
            className="cp-img-export-thumb"
          />
        ) : (
          <div className="cp-img-export-fallback" role="status">
            <ImageIcon size={20} aria-hidden="true" />
            <span>{label("imageExportPreviewFallback")}</span>
          </div>
        )}
      </div>

      <div className="cp-img-export-controls">
        <div
          className="cp-segmented"
          role="group"
          aria-label={label("imageExportLayoutLabel")}
        >
          <button
            type="button"
            className={`cp-seg-btn${layoutMode === "standard" ? " is-active" : ""}`}
            aria-pressed={layoutMode === "standard"}
            onClick={() => setLayoutMode("standard")}
          >
            <LayoutTemplate size={12} aria-hidden="true" />
            <span>{label("imageExportLayoutStandard")}</span>
          </button>
          <button
            type="button"
            className={`cp-seg-btn${layoutMode === "primary-bg" ? " is-active" : ""}`}
            aria-pressed={layoutMode === "primary-bg"}
            onClick={() => setLayoutMode("primary-bg")}
          >
            <Palette size={12} aria-hidden="true" />
            <span>{label("imageExportLayoutPrimaryBg")}</span>
          </button>
        </div>

        <label className="cp-img-detail-toggle">
          <input
            type="checkbox"
            checked={showDetails}
            onChange={(e) => setShowDetails(e.target.checked)}
          />
          <span>{label("imageExportShowDetails")}</span>
        </label>
      </div>

      <div className="cp-img-export-subcontrols">
        {layoutMode === "standard" ? (
          <div
            className="cp-segmented"
            role="group"
            aria-label={label("imageExportThemeLabel")}
          >
            <button
              type="button"
              className={`cp-seg-btn${activeTheme === "light" ? " is-active" : ""}`}
              aria-pressed={activeTheme === "light"}
              onClick={() => setThemeOverride("light")}
            >
              <Sun size={12} aria-hidden="true" />
              <span>{label("imageExportThemeLight")}</span>
            </button>
            <button
              type="button"
              className={`cp-seg-btn${activeTheme === "dark" ? " is-active" : ""}`}
              aria-pressed={activeTheme === "dark"}
              onClick={() => setThemeOverride("dark")}
            >
              <Moon size={12} aria-hidden="true" />
              <span>{label("imageExportThemeDark")}</span>
            </button>
          </div>
        ) : (
          <div
            className="cp-img-primary-picker"
            role="group"
            aria-label={label("imageExportPrimaryColorLabel")}
          >
            <span className="cp-img-primary-label">
              {label("imageExportPrimaryColorLabel")}
            </span>
            <div className="cp-img-primary-dots">
              {enrichedInput.colors.map((item, idx) => {
                const isSelected = idx === safePrimaryIndex;
                const displayLabel = item.name
                  ? `${item.name} (${item.hex})`
                  : item.hex;
                return (
                  <button
                    key={`${item.hex}-${idx}`}
                    type="button"
                    className={`cp-img-primary-dot${isSelected ? " is-selected" : ""}`}
                    style={{ backgroundColor: item.hex }}
                    aria-pressed={isSelected}
                    aria-label={label("imageExportSelectPrimary", {
                      color: displayLabel,
                    })}
                    title={displayLabel}
                    onClick={() => setPrimaryColorIndex(idx)}
                  />
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="cp-img-export-actions">
        <button
          type="button"
          className="cp-btn cp-btn-primary cp-btn-sm"
          disabled={busyAction !== null}
          onClick={handleDownloadPng}
        >
          <Download size={14} aria-hidden="true" />
          <span>{label("imageExportDownloadBtn")}</span>
        </button>
        <button
          type="button"
          className="cp-btn cp-btn-secondary cp-btn-sm"
          disabled={busyAction !== null}
          onClick={handleCopyImage}
        >
          <Copy size={14} aria-hidden="true" />
          <span>{label("imageExportCopyBtn")}</span>
        </button>
      </div>
    </div>
  );
}
