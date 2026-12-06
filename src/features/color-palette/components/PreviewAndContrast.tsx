/**
 * @file Live UI preview and WCAG 2.1 contrast compliance inspector for the current palette.
 *
 * 实时 UI 预览与 WCAG 2.1 无障碍对比度检查区：展示按钮、卡片、标签与排版效果，并自动评估关键色彩组合及任意两色配对的 AA/AAA 达标状态。
 */
import { useState } from "react";
import { AlertTriangle, CheckCircle2, Moon, Sun, XCircle } from "lucide-react";
import { evaluateWcag, getReadableTextColor } from "../colorMath.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import type { ContrastResult, PaletteSwatch, WcagLevel } from "../types.ts";

interface PreviewAndContrastProps {
  swatches: PaletteSwatch[];
}

function WcagBadge({ result }: { result: ContrastResult }) {
  const { label } = useColorPaletteTranslation();
  const statusMap: Record<
    WcagLevel,
    { text: string; className: string; icon: "pass" | "warn" | "fail" }
  > = {
    AAA: {
      text: label("wcagPassAAA"),
      className: "cp-wcag-badge is-pass",
      icon: "pass",
    },
    AA: {
      text: label("wcagPassAA"),
      className: "cp-wcag-badge is-pass",
      icon: "pass",
    },
    "AA-Large": {
      text: label("wcagPassLarge"),
      className: "cp-wcag-badge is-warn",
      icon: "warn",
    },
    Fail: {
      text: label("wcagFail"),
      className: "cp-wcag-badge is-fail",
      icon: "fail",
    },
  };
  const meta = statusMap[result.level];

  return (
    <span className={meta.className}>
      {meta.icon === "pass" && <CheckCircle2 size={13} aria-hidden="true" />}
      {meta.icon === "warn" && <AlertTriangle size={13} aria-hidden="true" />}
      {meta.icon === "fail" && <XCircle size={13} aria-hidden="true" />}
      <span>{meta.text}</span>
    </span>
  );
}

export default function PreviewAndContrast({
  swatches,
}: PreviewAndContrastProps) {
  const { label } = useColorPaletteTranslation();
  const [canvasMode, setCanvasMode] = useState<"light" | "dark">("light");
  const [fgIndex, setFgIndex] = useState(0);
  const [bgIndex, setBgIndex] = useState(() =>
    swatches.length > 3 ? 3 : swatches.length - 1,
  );

  const primary = swatches[0]?.hex ?? "#3B82F6";
  const secondary = swatches[1]?.hex ?? primary;
  const accent = swatches[2]?.hex ?? secondary;
  const surfaceAccent = swatches[3]?.hex ?? secondary;
  const extra = swatches[4]?.hex ?? accent;

  const canvasBg = canvasMode === "light" ? "#FFFFFF" : "#141311";
  const cardBg = canvasMode === "light" ? "#FAFAF9" : "#1E1C1A";
  const canvasText = canvasMode === "light" ? "#1C1917" : "#E7E5E4";
  const mutedText = canvasMode === "light" ? "#57534D" : "#B8B3AD";

  const onPrimary = getReadableTextColor(primary);
  const onSecondary = getReadableTextColor(secondary);
  const onExtra = getReadableTextColor(extra);

  const safeFgIndex = Math.min(fgIndex, swatches.length - 1);
  const safeBgIndex = Math.min(bgIndex, swatches.length - 1);
  const customFg = swatches[safeFgIndex]?.hex ?? primary;
  const customBg = swatches[safeBgIndex]?.hex ?? canvasBg;
  const customResult = evaluateWcag(customFg, customBg);

  const keyPairs = [
    {
      id: "canvas-text",
      name: label("wcagPairCanvasText"),
      fg: canvasText,
      bg: cardBg,
    },
    {
      id: "primary-btn",
      name: label("wcagPairPrimaryBtn"),
      fg: onPrimary,
      bg: primary,
    },
    {
      id: "secondary-btn",
      name: label("wcagPairSecondaryBtn"),
      fg: onSecondary,
      bg: secondary,
    },
    {
      id: "accent-canvas",
      name: label("wcagPairAccentBadge"),
      fg: accent,
      bg: cardBg,
    },
    {
      id: "extra-chip",
      name: label("wcagPairHighlight"),
      fg: onExtra,
      bg: extra,
    },
  ].map((pair) => ({
    ...pair,
    result: evaluateWcag(pair.fg, pair.bg),
  }));

  return (
    <section className="cp-section" aria-labelledby="cp-preview-heading">
      <div className="cp-section-head">
        <h2 id="cp-preview-heading">{label("previewSection")}</h2>
        <div
          className="cp-segmented"
          role="group"
          aria-label={label("previewSection")}
        >
          <button
            type="button"
            className={`cp-seg-btn${canvasMode === "light" ? " is-active" : ""}`}
            onClick={() => setCanvasMode("light")}
            aria-pressed={canvasMode === "light"}
          >
            <Sun size={14} aria-hidden="true" />
            <span>{label("previewCanvasLight")}</span>
          </button>
          <button
            type="button"
            className={`cp-seg-btn${canvasMode === "dark" ? " is-active" : ""}`}
            onClick={() => setCanvasMode("dark")}
            aria-pressed={canvasMode === "dark"}
          >
            <Moon size={14} aria-hidden="true" />
            <span>{label("previewCanvasDark")}</span>
          </button>
        </div>
      </div>

      <div className="cp-preview-grid">
        <div
          className="cp-ui-canvas"
          style={{
            backgroundColor: canvasBg,
            color: canvasText,
            borderColor: canvasMode === "light" ? "#E7E5E4" : "#2E2B28",
          }}
        >
          <div
            className="cp-ui-card"
            style={{
              backgroundColor: cardBg,
              borderColor: `${surfaceAccent}55`,
            }}
          >
            <div className="cp-ui-badges">
              <span
                className="cp-ui-pill"
                style={{ backgroundColor: primary, color: onPrimary }}
              >
                {label("previewBadge")}
              </span>
              <span
                className="cp-ui-pill"
                style={{ backgroundColor: secondary, color: onSecondary }}
              >
                {primary}
              </span>
              <span
                className="cp-ui-pill cp-ui-pill-outline"
                style={{ color: accent, borderColor: accent }}
              >
                {accent}
              </span>
            </div>

            <h3 className="cp-ui-title" style={{ color: canvasText }}>
              {label("previewHeading")}
            </h3>
            <p className="cp-ui-body" style={{ color: mutedText }}>
              {label("previewBody")}
            </p>

            <div className="cp-ui-btn-row">
              <button
                type="button"
                className="cp-ui-demo-btn"
                style={{ backgroundColor: primary, color: onPrimary }}
              >
                {label("previewPrimaryAction")}
              </button>
              <button
                type="button"
                className="cp-ui-demo-btn"
                style={{ backgroundColor: secondary, color: onSecondary }}
              >
                {label("previewSecondaryAction")}
              </button>
              <button
                type="button"
                className="cp-ui-demo-btn cp-ui-demo-outline"
                style={{ color: accent, borderColor: accent }}
              >
                {label("previewOutlineAction")}
              </button>
            </div>
          </div>

          <div
            className="cp-ui-notice"
            style={{
              backgroundColor: `${extra}1F`,
              borderLeftColor: extra,
            }}
          >
            <strong style={{ color: canvasText }}>
              {label("previewAlertTitle")}
            </strong>
            <p style={{ color: mutedText }}>{label("previewAlertBody")}</p>
          </div>
        </div>

        <div className="cp-wcag-panel">
          <h3 className="cp-sub-heading">{label("wcagSection")}</h3>

          <div className="cp-wcag-list">
            {keyPairs.map((item) => (
              <div key={item.id} className="cp-wcag-row">
                <div className="cp-wcag-sample-group">
                  <span
                    className="cp-wcag-chip"
                    style={{ backgroundColor: item.bg, color: item.fg }}
                    aria-hidden="true"
                  >
                    Aa
                  </span>
                  <div className="cp-wcag-info">
                    <span className="cp-wcag-name">{item.name}</span>
                    <span className="cp-mono-sub">
                      {item.fg} / {item.bg}
                    </span>
                  </div>
                </div>
                <div className="cp-wcag-metrics">
                  <span className="cp-wcag-ratio cp-mono">
                    {item.result.ratio.toFixed(2)}:1
                  </span>
                  <WcagBadge result={item.result} />
                </div>
              </div>
            ))}
          </div>

          <div className="cp-wcag-custom">
            <div className="cp-wcag-custom-head">
              <span>{label("wcagCustomPair")}</span>
              <div className="cp-wcag-metrics">
                <span className="cp-wcag-ratio cp-mono">
                  {customResult.ratio.toFixed(2)}:1
                </span>
                <WcagBadge result={customResult} />
              </div>
            </div>
            <div className="cp-wcag-selects">
              <label className="cp-select-field">
                <span>{label("wcagForeground")}</span>
                <select
                  value={safeFgIndex}
                  onChange={(e) => setFgIndex(Number(e.target.value))}
                >
                  {swatches.map((s, idx) => (
                    <option key={s.id} value={idx}>
                      #{idx + 1} · {s.hex}
                    </option>
                  ))}
                </select>
              </label>
              <label className="cp-select-field">
                <span>{label("wcagBackground")}</span>
                <select
                  value={safeBgIndex}
                  onChange={(e) => setBgIndex(Number(e.target.value))}
                >
                  {swatches.map((s, idx) => (
                    <option key={s.id} value={idx}>
                      #{idx + 1} · {s.hex}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div
              className="cp-wcag-custom-preview"
              style={{ backgroundColor: customBg, color: customFg }}
            >
              <span>
                Aa Bb Cc — {customFg} on {customBg}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
