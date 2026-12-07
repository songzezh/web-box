/**
 * @file Pairings & Mini UI Preview tab inside ClassicPaletteDetailModal: lightweight UI
 * scene preview with role-shuffle rotation, plus all pairwise background/text contrast
 * cards with WCAG badges, AA+ filtering, and one-click CSS snippet copy.
 *
 * 组合与预览面板：提供可轮换角色映射的轻量 UI 场景预览（Banner、按钮、徽章、进度条与柱状图），以及色卡内全部前景/背景双色搭配卡片（含 WCAG 对比度、AA+ 过滤与点击复制 CSS）。
 */
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Shuffle,
  XCircle,
} from "lucide-react";
import {
  buildGradientValue,
  generateColorPairings,
  getReadableTextColor,
} from "../colorMath.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import { resolveLocalizedText } from "../paletteRepository.ts";
import type { ClassicPaletteColor, ContrastResult } from "../types.ts";

interface PaletteCombinationPreviewTabProps {
  colors: ClassicPaletteColor[];
  onCopyCssSnippet: (css: string, toastMessage: string) => void;
}

const BAR_HEIGHTS = [46, 78, 62, 92, 54, 70] as const;

function PairingBadge({ result }: { result: ContrastResult }) {
  const { label } = useColorPaletteTranslation();
  if (result.aaaNormal) {
    return (
      <span className="cp-wcag-badge is-pass">
        <CheckCircle2 size={12} aria-hidden="true" />
        <span>AAA</span>
      </span>
    );
  }
  if (result.aaNormal) {
    return (
      <span className="cp-wcag-badge is-pass">
        <CheckCircle2 size={12} aria-hidden="true" />
        <span>AA</span>
      </span>
    );
  }
  if (result.aaLarge) {
    return (
      <span className="cp-wcag-badge is-warn">
        <AlertTriangle size={12} aria-hidden="true" />
        <span>AA Large</span>
      </span>
    );
  }
  return (
    <span className="cp-wcag-badge is-fail">
      <XCircle size={12} aria-hidden="true" />
      <span>{label("pairingsLowContrast")}</span>
    </span>
  );
}

export default function PaletteCombinationPreviewTab({
  colors,
  onCopyCssSnippet,
}: PaletteCombinationPreviewTabProps) {
  const { isZh, label } = useColorPaletteTranslation();
  const [roleOffset, setRoleOffset] = useState(0);
  const [aaOnly, setAaOnly] = useState(false);

  const hexList = useMemo(
    () => colors.map((c) => c.hex.toUpperCase()),
    [colors],
  );

  const pickRole = (slot: number) => {
    if (hexList.length === 0) return "#3B82F6";
    return hexList[(slot + roleOffset) % hexList.length];
  };

  const primary = pickRole(0);
  const secondary = pickRole(1);
  const accent = pickRole(2);
  const surface = pickRole(3);
  const extra = pickRole(4);

  const onPrimary = getReadableTextColor(primary);
  const onSecondary = getReadableTextColor(secondary);
  const onSurface = getReadableTextColor(surface);
  const onAccent = getReadableTextColor(accent);

  const allPairings = useMemo(
    () =>
      generateColorPairings(
        colors.map((c) => ({
          hex: c.hex.toUpperCase(),
          name: resolveLocalizedText(c.name, isZh) || undefined,
        })),
      ),
    [colors, isZh],
  );

  const visiblePairings = useMemo(
    () =>
      aaOnly ? allPairings.filter((p) => p.contrast.aaNormal) : allPairings,
    [allPairings, aaOnly],
  );

  const aaRatioPercent =
    allPairings.length > 0
      ? Math.round(
          (allPairings.filter((p) => p.contrast.aaNormal).length /
            allPairings.length) *
            100,
        )
      : 0;

  return (
    <div className="cp-combo-tab">
      <section className="cp-combo-section" aria-label={label("miniUiHeading")}>
        <div className="cp-grad-head">
          <h3 className="cp-sub-heading">{label("miniUiHeading")}</h3>
          <button
            type="button"
            className="cp-btn cp-btn-secondary cp-btn-sm"
            onClick={() =>
              setRoleOffset((prev) => (prev + 1) % Math.max(1, hexList.length))
            }
          >
            <Shuffle size={13} aria-hidden="true" />
            <span>{label("miniUiShuffle")}</span>
          </button>
        </div>

        <div className="cp-mini-ui-grid">
          <div
            className="cp-mini-banner"
            style={{
              background: buildGradientValue([primary, secondary], "135deg"),
              color: onPrimary,
            }}
          >
            <span
              className="cp-mini-badge"
              style={{ backgroundColor: accent, color: onAccent }}
            >
              {label("miniUiBannerBadge")}
            </span>
            <h4 className="cp-mini-banner-title">
              {label("miniUiBannerTitle")}
            </h4>
            <p className="cp-mini-banner-body">{label("miniUiBannerBody")}</p>
            <div className="cp-mini-banner-actions">
              <span
                className="cp-mini-btn"
                style={{ backgroundColor: surface, color: onSurface }}
              >
                {label("miniUiPrimaryBtn")}
              </span>
              <span
                className="cp-mini-btn cp-mini-btn-ghost"
                style={{ borderColor: onPrimary, color: onPrimary }}
              >
                {label("miniUiSecondaryBtn")}
              </span>
            </div>
          </div>

          <div
            className="cp-mini-metrics-card"
            style={{
              backgroundColor: surface,
              color: onSurface,
            }}
          >
            <div className="cp-mini-progress-block">
              <div className="cp-mini-progress-head">
                <span>{label("miniUiProgressLabel")}</span>
                <strong className="cp-mono">{aaRatioPercent}%</strong>
              </div>
              <div
                className="cp-mini-progress-track"
                style={{ backgroundColor: `${onSurface}22` }}
              >
                <div
                  className="cp-mini-progress-fill"
                  style={{
                    width: `${Math.max(14, aaRatioPercent)}%`,
                    background: buildGradientValue([primary, accent], "90deg"),
                  }}
                />
              </div>
            </div>

            <div className="cp-mini-chart-block">
              <div className="cp-mini-progress-head">
                <span>{label("miniUiChartLabel")}</span>
                <span
                  className="cp-mini-pill-tag"
                  style={{ backgroundColor: secondary, color: onSecondary }}
                >
                  {extra}
                </span>
              </div>
              <div className="cp-mini-bars" aria-hidden="true">
                {hexList.map((hex, idx) => (
                  <div key={`${hex}-${idx}`} className="cp-mini-bar-col">
                    <span
                      className="cp-mini-bar"
                      style={{
                        height: `${BAR_HEIGHTS[idx % BAR_HEIGHTS.length]}%`,
                        backgroundColor: pickRole(idx),
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        className="cp-combo-section"
        aria-label={label("pairingsHeading")}
      >
        <div className="cp-pairings-head">
          <div>
            <h3 className="cp-sub-heading">
              {label("pairingsHeading")}{" "}
              <span className="cp-pairings-count">
                ({label("pairingsCount", { count: visiblePairings.length })})
              </span>
            </h3>
            <p className="cp-grad-hint">{label("pairingsCopyHint")}</p>
          </div>
          <label className="cp-aa-filter-toggle">
            <input
              type="checkbox"
              checked={aaOnly}
              onChange={(e) => setAaOnly(e.target.checked)}
            />
            <span>{label("pairingsOnlyPass")}</span>
          </label>
        </div>

        {visiblePairings.length === 0 ? (
          <p className="cp-pairings-empty" role="status">
            {label("pairingsEmpty")}
          </p>
        ) : (
          <div className="cp-pairings-grid">
            {visiblePairings.map((pair) => (
              <button
                key={`${pair.bg}-${pair.fg}`}
                type="button"
                className="cp-pairing-card"
                onClick={() =>
                  onCopyCssSnippet(
                    pair.cssSnippet,
                    label("pairingsCopiedCss", { fg: pair.fg, bg: pair.bg }),
                  )
                }
                aria-label={`${pair.fg} on ${pair.bg} — ${pair.contrast.ratio.toFixed(2)}:1`}
              >
                <div
                  className="cp-pairing-sample"
                  style={{ backgroundColor: pair.bg, color: pair.fg }}
                >
                  <strong className="cp-pairing-title">
                    {label("pairingsSampleHeading")}
                  </strong>
                  <span className="cp-pairing-body">
                    {label("pairingsSampleBody")}
                  </span>
                </div>
                <div className="cp-pairing-footer">
                  <span className="cp-pairing-codes cp-mono">
                    {pair.fg} / {pair.bg}
                  </span>
                  <div className="cp-pairing-status">
                    <span className="cp-mono cp-pairing-ratio">
                      {pair.contrast.ratio.toFixed(2)}:1
                    </span>
                    <PairingBadge result={pair.contrast} />
                    <Copy
                      size={12}
                      aria-hidden="true"
                      className="cp-copy-icon"
                    />
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
