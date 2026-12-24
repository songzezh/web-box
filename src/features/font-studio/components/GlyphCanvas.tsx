/**
 * @file Standalone Vector Inspector Canvas (GlyphCanvas) — core foundation for
 * the future Phase-2 Font Designer. Renders exact font-space outlines, metric
 * guidelines (Ascender, Cap Height, x-Height, Baseline, Descender, x=0, Advance Width),
 * and Bezier On-curve / Off-curve anchors + control handles with zoom & SVG export.
 *
 * 独立单字矢量检视画布（GlyphCanvas）：未来字体设计器的核心画布雏形。
 */
import { useMemo, useState } from "react";
import {
  Copy,
  Download,
  Eye,
  Grid,
  Info,
  Maximize2,
  PenTool,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { toast } from "sonner";
import type { FontDocument, FontGlyphModel } from "../../../types/fontStudio";
import {
  buildGlyphSvgFilename,
  computeGlyphSvgBounds,
  exportGlyphToStandaloneSvg,
  formatUnicodeHex,
  glyphCommandsToSvgPath,
} from "../../../utils/fontStudio/glyphSvgExporter";
import { copyTextToClipboard } from "../../../utils/browser/clipboard";
import { downloadBlob } from "../../../utils/browser/fileExport";
import { useFontStudioTranslation } from "../i18n";

interface GlyphCanvasProps {
  doc: FontDocument;
  glyph: FontGlyphModel | null;
  previewTheme: "light" | "dark";
}

interface AnchorNode {
  x: number;
  y: number;
  kind: "on" | "off";
}

interface ControlHandle {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export default function GlyphCanvas({
  doc,
  glyph,
  previewTheme,
}: GlyphCanvasProps) {
  const { t } = useFontStudioTranslation();
  const [zoom, setZoom] = useState(1);
  const [showGuides, setShowGuides] = useState(true);
  const [showAnchors, setShowAnchors] = useState(true);
  const [wireframe, setWireframe] = useState(false);

  const canvasData = useMemo(() => {
    if (!glyph) return null;

    // SVG space uses Y-down: ySvg = -yFont
    const d = glyphCommandsToSvgPath(glyph.commands, {
      flipY: true,
      yOffset: 0,
      precision: 2,
    });

    const onCurve: AnchorNode[] = [];
    const offCurve: AnchorNode[] = [];
    const handles: ControlHandle[] = [];

    let prevX = 0;
    let prevY = 0;
    let startX = 0;
    let startY = 0;

    for (const cmd of glyph.commands) {
      if (cmd.type === "M" && cmd.x !== undefined && cmd.y !== undefined) {
        const sx = cmd.x;
        const sy = -cmd.y;
        onCurve.push({ x: sx, y: sy, kind: "on" });
        prevX = sx;
        prevY = sy;
        startX = sx;
        startY = sy;
      } else if (
        cmd.type === "L" &&
        cmd.x !== undefined &&
        cmd.y !== undefined
      ) {
        const sx = cmd.x;
        const sy = -cmd.y;
        onCurve.push({ x: sx, y: sy, kind: "on" });
        prevX = sx;
        prevY = sy;
      } else if (
        cmd.type === "Q" &&
        cmd.x1 !== undefined &&
        cmd.y1 !== undefined &&
        cmd.x !== undefined &&
        cmd.y !== undefined
      ) {
        const cx = cmd.x1;
        const cy = -cmd.y1;
        const ex = cmd.x;
        const ey = -cmd.y;
        offCurve.push({ x: cx, y: cy, kind: "off" });
        onCurve.push({ x: ex, y: ey, kind: "on" });
        handles.push({ x1: prevX, y1: prevY, x2: cx, y2: cy });
        handles.push({ x1: cx, y1: cy, x2: ex, y2: ey });
        prevX = ex;
        prevY = ey;
      } else if (
        cmd.type === "C" &&
        cmd.x1 !== undefined &&
        cmd.y1 !== undefined &&
        cmd.x2 !== undefined &&
        cmd.y2 !== undefined &&
        cmd.x !== undefined &&
        cmd.y !== undefined
      ) {
        const c1x = cmd.x1;
        const c1y = -cmd.y1;
        const c2x = cmd.x2;
        const c2y = -cmd.y2;
        const ex = cmd.x;
        const ey = -cmd.y;
        offCurve.push({ x: c1x, y: c1y, kind: "off" });
        offCurve.push({ x: c2x, y: c2y, kind: "off" });
        onCurve.push({ x: ex, y: ey, kind: "on" });
        handles.push({ x1: prevX, y1: prevY, x2: c1x, y2: c1y });
        handles.push({ x1: ex, y1: ey, x2: c2x, y2: c2y });
        prevX = ex;
        prevY = ey;
      } else if (cmd.type === "Z") {
        prevX = startX;
        prevY = startY;
      }
    }

    const contentMinX = Math.min(0, glyph.bbox.x1);
    const contentMaxX = Math.max(glyph.advanceWidth || 0, glyph.bbox.x2, 300);
    const contentTop = Math.max(doc.metrics.ascender, glyph.bbox.y2);
    const contentBottom = Math.min(doc.metrics.descender, glyph.bbox.y1);

    const baseWidth = Math.max(contentMaxX - contentMinX, 200);
    const baseHeight = Math.max(contentTop - contentBottom, 200);
    const padX = Math.max(baseWidth * 0.32, doc.metrics.unitsPerEm * 0.18);
    const padY = Math.max(baseHeight * 0.2, doc.metrics.unitsPerEm * 0.14);

    const fullMinX = contentMinX - padX;
    const fullMinY = -contentTop - padY;
    const fullWidth = baseWidth + padX * 2;
    const fullHeight = baseHeight + padY * 2;

    return {
      d,
      onCurve,
      offCurve,
      handles,
      fullMinX,
      fullMinY,
      fullWidth,
      fullHeight,
    };
  }, [glyph, doc.metrics]);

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

  if (!glyph || !canvasData) {
    return (
      <div
        className="fs-stage-body fs-preview-theme"
        data-preview-theme={previewTheme}
      >
        <div className="fs-notice-box">
          <PenTool size={24} aria-hidden="true" />
          <p className="fs-notice-desc">{t("selectGlyphHint")}</p>
        </div>
      </div>
    );
  }

  // Apply zoom centered on the full bounding area
  const vbWidth = canvasData.fullWidth / zoom;
  const vbHeight = canvasData.fullHeight / zoom;
  const cx = canvasData.fullMinX + canvasData.fullWidth / 2;
  const cy = canvasData.fullMinY + canvasData.fullHeight / 2;
  const vbMinX = cx - vbWidth / 2;
  const vbMinY = cy - vbHeight / 2;

  // Resolution-independent visual unit relative to current viewBox height
  const unit = vbHeight / 420;
  const labelFontSize = Math.max(unit * 10.5, 1);

  const horizontalGuides: Array<{
    label: string;
    fontY: number;
    color: string;
    dashed?: boolean;
  }> = [
    {
      label: `Ascender (${doc.metrics.ascender})`,
      fontY: doc.metrics.ascender,
      color: "var(--fs-guide-metric)",
      dashed: true,
    },
    ...(doc.metrics.capHeight !== undefined
      ? [
          {
            label: `Cap Height (${doc.metrics.capHeight})`,
            fontY: doc.metrics.capHeight,
            color: "var(--fs-guide-metric)",
            dashed: true,
          },
        ]
      : []),
    ...(doc.metrics.xHeight !== undefined
      ? [
          {
            label: `x-Height (${doc.metrics.xHeight})`,
            fontY: doc.metrics.xHeight,
            color: "var(--fs-guide-metric)",
            dashed: true,
          },
        ]
      : []),
    {
      label: "Baseline (0)",
      fontY: 0,
      color: "var(--fs-guide-baseline)",
      dashed: false,
    },
    {
      label: `Descender (${doc.metrics.descender})`,
      fontY: doc.metrics.descender,
      color: "var(--fs-guide-metric)",
      dashed: true,
    },
  ];

  async function handleCopySvgPath() {
    if (!glyph) return;
    const bounds = computeGlyphSvgBounds(glyph, doc.metrics);
    const pathD = glyphCommandsToSvgPath(glyph.commands, {
      flipY: true,
      yOffset: bounds.yOffset,
    });
    const ok = await copyTextToClipboard(pathD);
    if (ok) {
      toast.success(t("copiedSvgPath"));
    } else {
      toast.error(t("copyFailed"));
    }
  }

  function handleDownloadSvg() {
    if (!glyph) return;
    const svgText = exportGlyphToStandaloneSvg(glyph, doc.metrics);
    const fileName = buildGlyphSvgFilename(doc.metadata.familyName, glyph);
    downloadBlob(
      new Blob([svgText], { type: "image/svg+xml;charset=utf-8" }),
      fileName,
    );
    toast.success(t("downloadedSvg", { name: fileName }));
  }

  return (
    <div className="fs-inspector-wrap">
      {/* Canvas Toolbar */}
      <div className="fs-canvas-toolbar">
        <div className="fs-canvas-toolbar-group">
          <button
            type="button"
            className="fs-btn fs-btn--sm"
            title={t("zoomFit")}
            onClick={() => setZoom(1)}
          >
            <Maximize2 size={12} aria-hidden="true" />
            {t("zoomFit")}
          </button>
          <button
            type="button"
            className="fs-btn fs-btn--sm"
            aria-label={t("zoomOut")}
            onClick={() =>
              setZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))
            }
          >
            <ZoomOut size={13} aria-hidden="true" />
          </button>
          <span
            className="fs-mono"
            style={{ fontSize: "12px", minWidth: "42px", textAlign: "center" }}
          >
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            className="fs-btn fs-btn--sm"
            aria-label={t("zoomIn")}
            onClick={() =>
              setZoom((z) => Math.min(4, Number((z + 0.25).toFixed(2))))
            }
          >
            <ZoomIn size={13} aria-hidden="true" />
          </button>

          <button
            type="button"
            className={`fs-btn fs-btn--sm${showGuides ? " is-active" : ""}`}
            aria-pressed={showGuides}
            onClick={() => setShowGuides((v) => !v)}
          >
            <Grid size={12} aria-hidden="true" />
            {t("toggleGuides")}
          </button>
          <button
            type="button"
            className={`fs-btn fs-btn--sm${showAnchors ? " is-active" : ""}`}
            aria-pressed={showAnchors}
            onClick={() => setShowAnchors((v) => !v)}
          >
            <PenTool size={12} aria-hidden="true" />
            {t("toggleAnchors")}
          </button>
          <button
            type="button"
            className={`fs-btn fs-btn--sm${wireframe ? " is-active" : ""}`}
            aria-pressed={wireframe}
            onClick={() => setWireframe((v) => !v)}
          >
            <Eye size={12} aria-hidden="true" />
            {t("toggleWireframe")}
          </button>
        </div>

        <div className="fs-canvas-toolbar-group">
          <button
            type="button"
            className="fs-btn fs-btn--sm"
            disabled={!canvasData.d}
            onClick={handleCopySvgPath}
          >
            <Copy size={12} aria-hidden="true" />
            {t("copySvgPath")}
          </button>
          <button
            type="button"
            className="fs-btn fs-btn--sm"
            disabled={!canvasData.d}
            onClick={handleDownloadSvg}
          >
            <Download size={12} aria-hidden="true" />
            {t("downloadSvg")}
          </button>
        </div>
      </div>

      {/* Responsive SVG Vector Viewport */}
      <div
        className="fs-canvas-viewport fs-preview-theme"
        data-preview-theme={previewTheme}
      >
        <svg
          className="fs-canvas-svg"
          viewBox={`${vbMinX} ${vbMinY} ${vbWidth} ${vbHeight}`}
          role="img"
          aria-label={`Glyph ${glyph.name} vector outline`}
        >
          {/* Metric Guidelines */}
          {showGuides && (
            <g className="fs-svg-guides">
              {/* Vertical x=0 & Advance Width lines */}
              <line
                x1={0}
                y1={vbMinY}
                x2={0}
                y2={vbMinY + vbHeight}
                stroke="var(--fs-guide-advance)"
                strokeWidth={unit * 1.1}
                strokeDasharray={`${unit * 4} ${unit * 4}`}
                opacity={0.75}
              />
              <text
                x={unit * 4}
                y={vbMinY + labelFontSize * 1.3}
                fill="var(--fs-guide-advance)"
                fontSize={labelFontSize}
                fontFamily="var(--font-mono)"
              >
                x=0
              </text>

              <line
                x1={glyph.advanceWidth}
                y1={vbMinY}
                x2={glyph.advanceWidth}
                y2={vbMinY + vbHeight}
                stroke="var(--fs-guide-advance)"
                strokeWidth={unit * 1.1}
                strokeDasharray={`${unit * 4} ${unit * 4}`}
                opacity={0.75}
              />
              <text
                x={glyph.advanceWidth + unit * 4}
                y={vbMinY + labelFontSize * 1.3}
                fill="var(--fs-guide-advance)"
                fontSize={labelFontSize}
                fontFamily="var(--font-mono)"
              >
                AW {glyph.advanceWidth}
              </text>

              {/* Horizontal Metric Lines */}
              {horizontalGuides.map((g) => {
                const svgY = -g.fontY;
                return (
                  <g key={g.label}>
                    <line
                      x1={vbMinX}
                      y1={svgY}
                      x2={vbMinX + vbWidth}
                      y2={svgY}
                      stroke={g.color}
                      strokeWidth={g.dashed ? unit * 0.9 : unit * 1.3}
                      strokeDasharray={
                        g.dashed ? `${unit * 5} ${unit * 4}` : undefined
                      }
                      opacity={g.dashed ? 0.55 : 0.8}
                    />
                    <text
                      x={vbMinX + unit * 8}
                      y={svgY - unit * 3}
                      fill={g.color}
                      fontSize={labelFontSize}
                      fontFamily="var(--font-mono)"
                      opacity={0.9}
                    >
                      {g.label}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Glyph Vector Path */}
          {canvasData.d && (
            <path
              d={canvasData.d}
              fill={wireframe ? "none" : "var(--fs-canvas-text)"}
              fillOpacity={wireframe ? 0 : showAnchors ? 0.16 : 0.92}
              stroke="var(--fs-canvas-text)"
              strokeWidth={unit * (wireframe ? 1.6 : 1.25)}
              strokeLinejoin="round"
            />
          )}

          {/* Bezier Control Handles & Anchors */}
          {showAnchors && canvasData.d && (
            <g className="fs-svg-anchors">
              {canvasData.handles.map((h, idx) => (
                <line
                  key={`h-${idx}`}
                  x1={h.x1}
                  y1={h.y1}
                  x2={h.x2}
                  y2={h.y2}
                  stroke="var(--fs-handle-line)"
                  strokeWidth={unit * 0.9}
                  strokeDasharray={`${unit * 2.5} ${unit * 2.5}`}
                />
              ))}

              {/* Off-curve control points: hollow circles */}
              {canvasData.offCurve.map((pt, idx) => (
                <circle
                  key={`off-${idx}`}
                  cx={pt.x}
                  cy={pt.y}
                  r={unit * 3}
                  fill="var(--fs-canvas-bg)"
                  stroke="var(--fs-anchor-off)"
                  strokeWidth={unit * 1.4}
                />
              ))}

              {/* On-curve anchor points: solid squares */}
              {canvasData.onCurve.map((pt, idx) => {
                const size = unit * 5.6;
                return (
                  <rect
                    key={`on-${idx}`}
                    x={pt.x - size / 2}
                    y={pt.y - size / 2}
                    width={size}
                    height={size}
                    fill="var(--fs-anchor-on)"
                    stroke="var(--fs-canvas-bg)"
                    strokeWidth={unit * 0.9}
                  />
                );
              })}
            </g>
          )}
        </svg>

        {!canvasData.d && (
          <div
            style={{
              position: "absolute",
              fontSize: "12.5px",
              color: "var(--fs-canvas-muted)",
            }}
          >
            {t("emptyOutlineNote")}
          </div>
        )}

        {showAnchors && canvasData.d && (
          <div className="fs-canvas-legend" aria-hidden="true">
            <span className="fs-legend-item">
              <span className="fs-legend-dot fs-legend-dot--on" />
              {t("legendOnCurve")} ({canvasData.onCurve.length})
            </span>
            <span className="fs-legend-item">
              <span className="fs-legend-dot fs-legend-dot--off" />
              {t("legendOffCurve")} ({canvasData.offCurve.length})
            </span>
          </div>
        )}
      </div>

      {/* Bottom Compact Glyph Metrics Bar */}
      <div className="fs-inspector-metrics">
        <span className="fs-inspector-metric">
          <span className="fs-inspector-metric-label">{t("metricIndex")}:</span>
          <span className="fs-inspector-metric-val">{glyph.index}</span>
        </span>
        <span className="fs-inspector-metric">
          <span className="fs-inspector-metric-label">{t("metricName")}:</span>
          <span className="fs-inspector-metric-val">{glyph.name}</span>
        </span>
        <span className="fs-inspector-metric">
          <span className="fs-inspector-metric-label">
            {t("metricUnicode")}:
          </span>
          <span className="fs-inspector-metric-val">
            {formatUnicodeHex(glyph.unicode)}
            {glyph.char ? ` (${glyph.char})` : ""}
          </span>
        </span>
        <span className="fs-inspector-metric">
          <span className="fs-inspector-metric-label">
            {t("metricAdvance")}:
          </span>
          <span className="fs-inspector-metric-val">{glyph.advanceWidth}</span>
        </span>
        <span className="fs-inspector-metric">
          <span className="fs-inspector-metric-label">{t("metricLsb")}:</span>
          <span className="fs-inspector-metric-val">
            {glyph.leftSideBearing}
          </span>
        </span>
        <span className="fs-inspector-metric">
          <span className="fs-inspector-metric-label">{t("metricRsb")}:</span>
          <span className="fs-inspector-metric-val">
            {glyph.rightSideBearing}
          </span>
        </span>
        <span className="fs-inspector-metric">
          <span className="fs-inspector-metric-label">{t("metricBbox")}:</span>
          <span className="fs-inspector-metric-val">
            [{Math.round(glyph.bbox.x1)}, {Math.round(glyph.bbox.y1)},{" "}
            {Math.round(glyph.bbox.x2)}, {Math.round(glyph.bbox.y2)}]
          </span>
        </span>
      </div>
    </div>
  );
}
