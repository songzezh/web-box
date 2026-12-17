/**
 * @file Compact reusable minimalist PNG export preview & controls card powered by native
 * Canvas 2D rendering (zero DOM-screenshot libraries). Supports 2 layouts ("Minimal
 * Standard" / "Primary BG"), 5 aspect ratios ("auto" / "16:9" / "1:1" / "3:4" / "9:16"),
 * 3 label modes ("hex" / "hex-name" / "none"), primary color dot picker, overflow-safe
 * preview, PNG download, and clipboard image copy.
 *
 * 可复用的极简高清色卡 PNG 预览与导出卡片：支持「极简标准 / 主色背景」双版式、5 种画布比例、3 种文字标记模式、动态主色点选、防溢出缩略图预览及 PNG 下载/剪贴板复制。
 */
import { useMemo, useState } from "react";
import {
  Blend,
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
  PALETTE_ASPECT_RATIOS,
  PALETTE_LABEL_MODES,
  clampPrimaryColorIndex,
  copyPaletteImageToClipboard,
  downloadPaletteImage,
  renderPaletteToDataUrl,
  type PaletteImageAspectRatio,
  type PaletteImageInput,
  type PaletteImageLabelMode,
  type PaletteImageLayoutMode,
  type PaletteImageOptions,
  type PaletteImageTheme,
} from "../paletteImageExporter.ts";

interface PaletteImageExportCardProps {
  imageInput: PaletteImageInput;
  compact?: boolean;
  onExportDone?: () => void;
}

const RATIO_LABEL_KEYS: Record<
  PaletteImageAspectRatio,
  | "imageExportRatioAuto"
  | "imageExportRatio16x9"
  | "imageExportRatio1x1"
  | "imageExportRatio3x4"
  | "imageExportRatio9x16"
> = {
  auto: "imageExportRatioAuto",
  "16:9": "imageExportRatio16x9",
  "1:1": "imageExportRatio1x1",
  "3:4": "imageExportRatio3x4",
  "9:16": "imageExportRatio9x16",
};

const LABEL_MODE_KEYS: Record<
  PaletteImageLabelMode,
  | "imageExportLabelHex"
  | "imageExportLabelHexName"
  | "imageExportLabelNone"
> = {
  hex: "imageExportLabelHex",
  "hex-name": "imageExportLabelHexName",
  none: "imageExportLabelNone",
};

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
  const [aspectRatio, setAspectRatio] =
    useState<PaletteImageAspectRatio>("auto");
  const [labelMode, setLabelMode] = useState<PaletteImageLabelMode>("hex");
  const [busyAction, setBusyAction] = useState<"download" | "copy" | null>(
    null,
  );

  const activeTheme: PaletteImageTheme =
    themeOverride ?? (resolvedTheme === "dark" ? "dark" : "light");
  const safePrimaryIndex = clampPrimaryColorIndex(
    primaryColorIndex,
    imageInput.colors.length,
  );

  const buildExportOptions = (scale: number): PaletteImageOptions => ({
    layout: layoutMode,
    primaryColorIndex: safePrimaryIndex,
    theme: activeTheme,
    aspectRatio,
    labelMode,
    scale,
  });

  const previewDataUrl = useMemo(() => {
    try {
      return renderPaletteToDataUrl(imageInput, {
        layout: layoutMode,
        primaryColorIndex: safePrimaryIndex,
        theme: activeTheme,
        aspectRatio,
        labelMode,
        scale: 1,
      });
    } catch {
      return null;
    }
  }, [
    imageInput,
    layoutMode,
    safePrimaryIndex,
    activeTheme,
    aspectRatio,
    labelMode,
  ]);

  const handleDownloadPng = async () => {
    setBusyAction("download");
    try {
      const fileName = await downloadPaletteImage(
        imageInput,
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
        imageInput,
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
            alt={label("imageExportPreviewAlt", { name: imageInput.name })}
            className="cp-img-export-thumb"
          />
        ) : (
          <div className="cp-img-export-fallback" role="status">
            <ImageIcon size={20} aria-hidden="true" />
            <span>{label("imageExportPreviewFallback")}</span>
          </div>
        )}
      </div>

      <div className="cp-img-options-stack">
        <div className="cp-img-option-row">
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
            <button
              type="button"
              className={`cp-seg-btn${layoutMode === "gradient-card" ? " is-active" : ""}`}
              aria-pressed={layoutMode === "gradient-card"}
              onClick={() => setLayoutMode("gradient-card")}
            >
              <Blend size={12} aria-hidden="true" />
              <span>{label("imageExportLayoutGradient")}</span>
            </button>
          </div>

          {layoutMode !== "primary-bg" ? (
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
              <span className="cp-img-option-label">
                {label("imageExportPrimaryColorLabel")}
              </span>
              <div className="cp-img-primary-dots">
                {imageInput.colors.map((item, idx) => {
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

        <div className="cp-img-option-row">
          <div
            className="cp-segmented"
            role="group"
            aria-label={label("imageExportRatioLabel")}
          >
            {PALETTE_ASPECT_RATIOS.map((ratio) => (
              <button
                key={ratio}
                type="button"
                className={`cp-seg-btn${aspectRatio === ratio ? " is-active" : ""}`}
                aria-pressed={aspectRatio === ratio}
                onClick={() => setAspectRatio(ratio)}
              >
                {label(RATIO_LABEL_KEYS[ratio])}
              </button>
            ))}
          </div>

          <div
            className="cp-segmented"
            role="group"
            aria-label={label("imageExportLabelModeLabel")}
          >
            {PALETTE_LABEL_MODES.map((mode) => (
              <button
                key={mode}
                type="button"
                className={`cp-seg-btn${labelMode === mode ? " is-active" : ""}`}
                aria-pressed={labelMode === mode}
                onClick={() => setLabelMode(mode)}
              >
                {label(LABEL_MODE_KEYS[mode])}
              </button>
            ))}
          </div>
        </div>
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
