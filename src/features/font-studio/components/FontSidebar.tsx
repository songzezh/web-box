/**
 * @file Left fixed-width property & control sidebar for Font Studio.
 * Displays metadata summary (with collapsible license/copyright/designer),
 * vertical metrics (UPM), Variable Axes sliders, and OpenType Features pills.
 *
 * 字体工坊左侧属性与控制面板：基础元数据、核心垂直度量、可变字体轴滑块与 OpenType 特性开关。
 */
import { useState } from "react";
import { ChevronDown, ChevronRight, RotateCcw } from "lucide-react";
import type { FontDocument } from "../../../types/fontStudio";
import { formatFileSize } from "../../../utils/fontStudio/fontParser";
import {
  AXIS_NAME_FALLBACK,
  getOpenTypeFeatureLabel,
} from "../../../utils/fontStudio/featureMeta";
import { useFontStudioTranslation } from "../i18n";

interface FontSidebarProps {
  doc: FontDocument;
  axisValues: Record<string, number>;
  enabledFeatures: Record<string, boolean>;
  onAxisChange: (tag: string, value: number) => void;
  onResetAxes: () => void;
  onToggleFeature: (tag: string) => void;
}

export default function FontSidebar({
  doc,
  axisValues,
  enabledFeatures,
  onAxisChange,
  onResetAxes,
  onToggleFeature,
}: FontSidebarProps) {
  const { isZh, t } = useFontStudioTranslation();
  const [showDetails, setShowDetails] = useState(false);

  const hasExtraMeta = Boolean(
    doc.metadata.designer ||
    doc.metadata.manufacturer ||
    doc.metadata.copyright ||
    doc.metadata.license ||
    doc.metadata.licenseUrl,
  );

  const metricRows: Array<{ label: string; value: string }> = [
    { label: t("ascender"), value: String(doc.metrics.ascender) },
    ...(doc.metrics.capHeight !== undefined
      ? [{ label: t("capHeight"), value: String(doc.metrics.capHeight) }]
      : []),
    ...(doc.metrics.xHeight !== undefined
      ? [{ label: t("xHeight"), value: String(doc.metrics.xHeight) }]
      : []),
    { label: t("descender"), value: String(doc.metrics.descender) },
    { label: t("lineGap"), value: String(doc.metrics.lineGap) },
    ...(doc.metrics.weightClass !== undefined
      ? [{ label: t("weightClass"), value: String(doc.metrics.weightClass) }]
      : []),
  ];

  return (
    <aside className="fs-sidebar" aria-label={t("sectionMetadata")}>
      <div className="fs-sidebar-scroll">
        {/* 1. Basic Metadata Summary */}
        <section className="fs-card">
          <div className="fs-card-head">
            <span className="fs-card-title">{t("sectionMetadata")}</span>
            <span className="fs-format-badge">{doc.format.toUpperCase()}</span>
          </div>

          <div className="fs-kv-grid">
            <div className="fs-kv-item">
              <span className="fs-kv-label">{t("family")}</span>
              <span className="fs-kv-val" title={doc.metadata.familyName}>
                {doc.metadata.familyName}
              </span>
            </div>
            <div className="fs-kv-item">
              <span className="fs-kv-label">{t("subfamily")}</span>
              <span className="fs-kv-val" title={doc.metadata.subfamilyName}>
                {doc.metadata.subfamilyName}
              </span>
            </div>
            <div className="fs-kv-item">
              <span className="fs-kv-label">{t("version")}</span>
              <span className="fs-kv-val fs-mono" title={doc.metadata.version}>
                {doc.metadata.version}
              </span>
            </div>
            <div className="fs-kv-item">
              <span className="fs-kv-label">{t("upm")}</span>
              <span className="fs-kv-val fs-mono">
                {doc.vectorSupported ? doc.metrics.unitsPerEm : "—"}
              </span>
            </div>
            <div className="fs-kv-item">
              <span className="fs-kv-label">{t("glyphs")}</span>
              <span className="fs-kv-val fs-mono">
                {doc.vectorSupported
                  ? doc.metrics.glyphCount.toLocaleString()
                  : "—"}
              </span>
            </div>
            <div className="fs-kv-item">
              <span className="fs-kv-label">{t("fileSize")}</span>
              <span className="fs-kv-val fs-mono">
                {formatFileSize(doc.fileSize)}
              </span>
            </div>
          </div>

          {hasExtraMeta && (
            <>
              <button
                type="button"
                className="fs-details-toggle"
                aria-expanded={showDetails}
                onClick={() => setShowDetails((prev) => !prev)}
              >
                {showDetails ? (
                  <ChevronDown size={13} aria-hidden="true" />
                ) : (
                  <ChevronRight size={13} aria-hidden="true" />
                )}
                {showDetails ? t("hideMetadata") : t("moreMetadata")}
              </button>

              {showDetails && (
                <div className="fs-details-list">
                  {doc.metadata.postScriptName && (
                    <div>
                      <strong>{t("postScriptName")}:</strong>{" "}
                      <span className="fs-mono">
                        {doc.metadata.postScriptName}
                      </span>
                    </div>
                  )}
                  {doc.metadata.designer && (
                    <div>
                      <strong>{t("designer")}:</strong> {doc.metadata.designer}
                    </div>
                  )}
                  {doc.metadata.manufacturer && (
                    <div>
                      <strong>{t("manufacturer")}:</strong>{" "}
                      {doc.metadata.manufacturer}
                    </div>
                  )}
                  {doc.metadata.copyright && (
                    <div>
                      <strong>{t("copyright")}:</strong>{" "}
                      {doc.metadata.copyright}
                    </div>
                  )}
                  {doc.metadata.license && (
                    <div>
                      <strong>{t("license")}:</strong> {doc.metadata.license}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </section>

        {/* 2. Core Vertical Metrics */}
        {doc.vectorSupported && (
          <section className="fs-card">
            <div className="fs-card-head">
              <span className="fs-card-title">{t("sectionMetrics")}</span>
            </div>
            <div className="fs-metrics-grid">
              {metricRows.map((row) => (
                <div key={row.label} className="fs-metric-chip">
                  <span className="fs-metric-chip-label">{row.label}</span>
                  <span className="fs-metric-chip-val">{row.value}</span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* 3. Variable Font Axes (shown only when fvar axes exist) */}
        {doc.axes.length > 0 && (
          <section className="fs-card">
            <div className="fs-card-head">
              <span className="fs-card-title">{t("sectionAxes")}</span>
              <button
                type="button"
                className="fs-btn fs-btn--sm"
                onClick={onResetAxes}
              >
                <RotateCcw size={12} aria-hidden="true" />
                {t("resetAxes")}
              </button>
            </div>
            <div className="fs-axis-list">
              {doc.axes.map((axis) => {
                const currentVal = axisValues[axis.tag] ?? axis.defaultValue;
                const step = axis.maxValue - axis.minValue <= 20 ? 0.1 : 1;
                const displayName =
                  isZh && AXIS_NAME_FALLBACK[axis.tag]
                    ? AXIS_NAME_FALLBACK[axis.tag].zh
                    : axis.name;
                return (
                  <div key={axis.tag} className="fs-axis-row">
                    <div className="fs-axis-head">
                      <span>
                        <span className="fs-axis-tag">{axis.tag}</span>{" "}
                        {displayName}
                      </span>
                      <span className="fs-mono">{currentVal}</span>
                    </div>
                    <input
                      type="range"
                      className="fs-range"
                      aria-label={`${axis.tag} ${displayName}`}
                      min={axis.minValue}
                      max={axis.maxValue}
                      step={step}
                      value={currentVal}
                      onChange={(e) =>
                        onAxisChange(axis.tag, Number(e.target.value))
                      }
                    />
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 4. OpenType Features */}
        <section className="fs-card">
          <div className="fs-card-head">
            <span className="fs-card-title">{t("sectionFeatures")}</span>
            {doc.features.length > 0 && (
              <span className="fs-kv-label fs-mono">{doc.features.length}</span>
            )}
          </div>
          {doc.features.length === 0 ? (
            <span className="fs-kv-label">{t("noFeatures")}</span>
          ) : (
            <div className="fs-feature-grid" title={t("featuresHint")}>
              {doc.features.map((tag) => {
                const isOn = Boolean(enabledFeatures[tag]);
                const label = getOpenTypeFeatureLabel(tag, isZh);
                return (
                  <button
                    key={tag}
                    type="button"
                    className={`fs-feature-pill${isOn ? " is-on" : ""}`}
                    aria-pressed={isOn}
                    title={`${tag} — ${label}`}
                    onClick={() => onToggleFeature(tag)}
                  >
                    {tag}
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </aside>
  );
}
