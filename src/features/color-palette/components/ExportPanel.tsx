/**
 * @file Multi-format export panel supporting CSS Variables, Tailwind Config, SCSS
 * Variables, and JSON with one-click copy and file download.
 *
 * 多格式导出面板：支持切换 CSS 变量、Tailwind 配置、SCSS 变量与 JSON，并提供一键复制和本地文件下载。
 */
import { useState } from "react";
import { Copy, Download } from "lucide-react";
import {
  EXPORT_FORMATS,
  formatPaletteExport,
  getExportFileMeta,
} from "../exporters.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type { ExportFormat, HarmonyRule } from "../types.ts";

interface ExportPanelProps {
  colors: string[];
  harmony: HarmonyRule;
  baseColor: string;
  paletteName?: string;
  onCopyCode: (code: string, formatLabel: string) => void;
  onDownloadCode: (code: string, fileName: string, mimeType: string) => void;
}

export default function ExportPanel({
  colors,
  harmony,
  baseColor,
  paletteName,
  onCopyCode,
  onDownloadCode,
}: ExportPanelProps) {
  const { label } = useColorPaletteTranslation();
  const [format, setFormat] = useState<ExportFormat>("css");

  const code = formatPaletteExport(
    { name: paletteName, harmony, baseColor, colors },
    format,
  );
  const formatLabel = label(`export.${format}`);
  const { fileName, mimeType } = getExportFileMeta(format, paletteName);

  return (
    <section className="cp-section cp-card" aria-labelledby="cp-export-heading">
      <div className="cp-section-head">
        <h2 id="cp-export-heading">{label("exportSection")}</h2>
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
            aria-selected={format === item}
            className={`cp-tab${format === item ? " is-active" : ""}`}
            onClick={() => setFormat(item)}
          >
            {label(`export.${item}`)}
          </button>
        ))}
      </div>

      <pre className="cp-code-block" aria-label={formatLabel}>
        <code>{code}</code>
      </pre>
    </section>
  );
}
