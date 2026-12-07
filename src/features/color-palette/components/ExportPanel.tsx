/**
 * @file Multi-format export panel supporting CSS Variables, Tailwind Config, SCSS
 * Variables, and JSON with one-click copy and file download.
 *
 * 多格式导出面板：支持切换 CSS 变量、Tailwind 配置、SCSS 变量与 JSON，并提供一键复制和本地文件下载。
 */
import { useMemo, useState } from "react";
import { Copy, Download, Image as ImageIcon } from "lucide-react";
import {
  EXPORT_FORMATS,
  formatPaletteExport,
  getExportFileMeta,
} from "../exporters.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type {
  PaletteImageColor,
  PaletteImageInput,
} from "../paletteImageExporter.ts";
import type { ExportFormat, HarmonyRule } from "../types.ts";
import PaletteImageExportCard from "./PaletteImageExportCard.tsx";

type ExportPanelTab = ExportFormat | "image";

interface ExportPanelProps {
  colors: string[];
  harmony: HarmonyRule;
  baseColor: string;
  paletteId?: string;
  paletteName?: string;
  categoryLabel?: string;
  description?: string;
  swatchDetails?: readonly PaletteImageColor[];
  onCopyCode: (code: string, formatLabel: string) => void;
  onDownloadCode: (code: string, fileName: string, mimeType: string) => void;
}

export default function ExportPanel({
  colors,
  harmony,
  baseColor,
  paletteId,
  paletteName,
  categoryLabel,
  description,
  swatchDetails,
  onCopyCode,
  onDownloadCode,
}: ExportPanelProps) {
  const { label } = useColorPaletteTranslation();
  const [activeTab, setActiveTab] = useState<ExportPanelTab>("css");

  const codeFormat: ExportFormat =
    activeTab === "image" ? "css" : activeTab;
  const code = formatPaletteExport(
    { name: paletteName, harmony, baseColor, colors },
    codeFormat,
  );
  const formatLabel = label(`export.${codeFormat}`);
  const { fileName, mimeType } = getExportFileMeta(codeFormat, paletteName);

  const imageInput = useMemo<PaletteImageInput>(() => {
    const resolvedColors: PaletteImageColor[] =
      swatchDetails && swatchDetails.length === colors.length
        ? swatchDetails.map((item, idx) => ({
            hex: colors[idx] ?? item.hex,
            name: item.name,
          }))
        : colors.map((hex) => ({ hex }));

    const harmonyLabel = label(`harmony.${harmony}`);
    return {
      id: paletteId,
      name: paletteName?.trim() || label("imageExportDefaultName"),
      categoryLabel: categoryLabel || harmonyLabel,
      description:
        description?.trim() ||
        label("imageExportHarmonyDesc", {
          harmony: harmonyLabel,
          base: baseColor.toUpperCase(),
        }),
      colors: resolvedColors,
      countLabel: label("imageExportCountLabel", {
        count: resolvedColors.length,
      }),
      brandLabel: "Web Toolbox · Color Palette",
    };
  }, [
    swatchDetails,
    colors,
    paletteId,
    paletteName,
    categoryLabel,
    description,
    harmony,
    baseColor,
    label,
  ]);

  return (
    <section className="cp-section cp-card" aria-labelledby="cp-export-heading">
      <div className="cp-section-head">
        <h2 id="cp-export-heading">{label("exportSection")}</h2>
        {activeTab !== "image" && (
          <div className="cp-export-actions">
            <button
              type="button"
              className="cp-btn cp-btn-secondary"
              onClick={() => onCopyCode(code, formatLabel)}
            >
              <Copy size={14} aria-hidden="true" />
              <span>{label("copyCode")}</span>
            </button>
            <button
              type="button"
              className="cp-btn cp-btn-primary"
              onClick={() => onDownloadCode(code, fileName, mimeType)}
            >
              <Download size={14} aria-hidden="true" />
              <span>{label("downloadFile")}</span>
            </button>
          </div>
        )}
      </div>

      <div
        className="cp-tabs"
        role="tablist"
        aria-label={label("exportSection")}
      >
        {EXPORT_FORMATS.map((item) => (
          <button
            key={item}
            type="button"
            role="tab"
            aria-selected={activeTab === item}
            className={`cp-tab${activeTab === item ? " is-active" : ""}`}
            onClick={() => setActiveTab(item)}
          >
            {label(`export.${item}`)}
          </button>
        ))}
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === "image"}
          className={`cp-tab cp-tab-with-icon${activeTab === "image" ? " is-active" : ""}`}
          onClick={() => setActiveTab("image")}
        >
          <ImageIcon size={13} aria-hidden="true" />
          <span>{label("export.image")}</span>
        </button>
      </div>

      {activeTab === "image" ? (
        <PaletteImageExportCard imageInput={imageInput} />
      ) : (
        <pre className="cp-code-block" aria-label={formatLabel}>
          <code>{code}</code>
        </pre>
      )}
    </section>
  );
}
