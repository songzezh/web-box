/**
 * @file Gradients & Transitions preview tab inside ClassicPaletteDetailModal: full
 * multi-color gradient canvas with direction/reverse/CSS copy, plus pairwise color
 * interpolation (smooth bar + clickable 5-7 discrete transition steps).
 *
 * 过渡与渐变预览面板：支持整套多色渐变方向切换/反转/一键复制 CSS，以及任意两色起止选择、平滑渐变条与 5~7 阶离散过渡色块点击复制。
 */
import { useState } from "react";
import { ArrowLeftRight, Blend, Copy } from "lucide-react";
import {
  GRADIENT_DIRECTIONS,
  buildGradientCss,
  buildGradientValue,
  getReadableTextColor,
  interpolateHexColors,
} from "../colorMath.ts";
import { useColorPaletteTranslation } from "../i18n.ts";
import { resolveLocalizedText } from "../paletteRepository.ts";
import type { ClassicPaletteColor, GradientDirection } from "../types.ts";

interface PaletteGradientsTabProps {
  colors: ClassicPaletteColor[];
  onCopyHex: (hex: string) => void;
  onCopyCssSnippet: (css: string, toastMessage: string) => void;
  onOpenInGradientStudio?: () => void;
}

const INTERPOLATION_STEPS = [5, 6, 7] as const;

export default function PaletteGradientsTab({
  colors,
  onCopyHex,
  onCopyCssSnippet,
  onOpenInGradientStudio,
}: PaletteGradientsTabProps) {
  const { isZh, label } = useColorPaletteTranslation();
  const [direction, setDirection] = useState<GradientDirection>("135deg");
  const [reversed, setReversed] = useState(false);

  const [startIdx, setStartIdx] = useState(0);
  const [endIdx, setEndIdx] = useState(() => Math.max(0, colors.length - 1));
  const [stepCount, setStepCount] = useState<number>(7);
  const [interpMode, setInterpMode] = useState<"rgb" | "hsl">("rgb");

  const hexList = colors.map((c) => c.hex.toUpperCase());
  const fullGradient = buildGradientValue(hexList, direction, reversed);
  const fullGradientCss = buildGradientCss(hexList, direction, reversed);

  const safeStartIdx = Math.min(startIdx, Math.max(0, colors.length - 1));
  const safeEndIdx = Math.min(endIdx, Math.max(0, colors.length - 1));
  const startHex = hexList[safeStartIdx] ?? "#3B82F6";
  const endHex = hexList[safeEndIdx] ?? startHex;

  const pairGradient = buildGradientValue([startHex, endHex], "90deg", false);
  const pairGradientCss = buildGradientCss([startHex, endHex], "90deg", false);
  const steps = interpolateHexColors(startHex, endHex, stepCount, interpMode);

  return (
    <div className="cp-gradients-tab">
      <section
        className="cp-grad-section"
        aria-label={label("gradientFullHeading")}
      >
        <div className="cp-grad-head">
          <h3 className="cp-sub-heading">{label("gradientFullHeading")}</h3>
          <div style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            {onOpenInGradientStudio && (
              <button
                type="button"
                className="cp-btn cp-btn-primary cp-btn-sm"
                onClick={onOpenInGradientStudio}
              >
                <Blend size={13} aria-hidden="true" />
                <span>{label("gradientOpenInStudio")}</span>
              </button>
            )}
            <button
              type="button"
              className="cp-btn cp-btn-secondary cp-btn-sm"
              onClick={() =>
                onCopyCssSnippet(fullGradientCss, label("gradientCopiedCss"))
              }
            >
              <Copy size={13} aria-hidden="true" />
              <span>{label("gradientCopyCss")}</span>
            </button>
          </div>
        </div>

        <div
          className="cp-grad-canvas"
          style={{ background: fullGradient }}
          role="img"
          aria-label={fullGradient}
        />

        <div className="cp-grad-controls">
          <div
            className="cp-grad-dir-group"
            role="group"
            aria-label={label("gradientFullHeading")}
          >
            {GRADIENT_DIRECTIONS.map((dir) => (
              <button
                key={dir}
                type="button"
                className={`cp-pill-btn cp-pill-sm${direction === dir ? " is-active" : ""}`}
                aria-pressed={direction === dir}
                onClick={() => setDirection(dir)}
              >
                {label(`gradientDir.${dir}`)}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={`cp-pill-btn cp-pill-sm${reversed ? " is-active" : ""}`}
            aria-pressed={reversed}
            onClick={() => setReversed((prev) => !prev)}
          >
            <ArrowLeftRight size={13} aria-hidden="true" />
            <span>{label("gradientReverse")}</span>
          </button>
        </div>
      </section>

      <section
        className="cp-grad-section"
        aria-label={label("transitionHeading")}
      >
        <div className="cp-grad-head">
          <div>
            <h3 className="cp-sub-heading">{label("transitionHeading")}</h3>
            <p className="cp-grad-hint">{label("transitionHint")}</p>
          </div>
          <button
            type="button"
            className="cp-btn cp-btn-secondary cp-btn-sm"
            onClick={() =>
              onCopyCssSnippet(pairGradientCss, label("gradientCopiedCss"))
            }
          >
            <Copy size={13} aria-hidden="true" />
            <span>{label("transitionCopyPairCss")}</span>
          </button>
        </div>

        <div className="cp-trans-pickers">
          <div className="cp-trans-picker-group">
            <span className="cp-field-label">
              {label("transitionStart")}:{" "}
              <code className="cp-mono">{startHex}</code>
            </span>
            <div
              className="cp-trans-dots"
              role="group"
              aria-label={label("transitionStart")}
            >
              {colors.map((c, idx) => {
                const name = resolveLocalizedText(c.name, isZh);
                return (
                  <button
                    key={`start-${c.hex}-${idx}`}
                    type="button"
                    className={`cp-trans-dot${safeStartIdx === idx ? " is-selected" : ""}`}
                    style={{ backgroundColor: c.hex }}
                    aria-pressed={safeStartIdx === idx}
                    aria-label={`${label("transitionStart")} ${name || c.hex}`}
                    title={name ? `${name} (${c.hex})` : c.hex}
                    onClick={() => setStartIdx(idx)}
                  />
                );
              })}
            </div>
          </div>

          <div className="cp-trans-picker-group">
            <span className="cp-field-label">
              {label("transitionEnd")}:{" "}
              <code className="cp-mono">{endHex}</code>
            </span>
            <div
              className="cp-trans-dots"
              role="group"
              aria-label={label("transitionEnd")}
            >
              {colors.map((c, idx) => {
                const name = resolveLocalizedText(c.name, isZh);
                return (
                  <button
                    key={`end-${c.hex}-${idx}`}
                    type="button"
                    className={`cp-trans-dot${safeEndIdx === idx ? " is-selected" : ""}`}
                    style={{ backgroundColor: c.hex }}
                    aria-pressed={safeEndIdx === idx}
                    aria-label={`${label("transitionEnd")} ${name || c.hex}`}
                    title={name ? `${name} (${c.hex})` : c.hex}
                    onClick={() => setEndIdx(idx)}
                  />
                );
              })}
            </div>
          </div>

          <div className="cp-trans-options">
            <div className="cp-grad-dir-group" role="group">
              {INTERPOLATION_STEPS.map((count) => (
                <button
                  key={count}
                  type="button"
                  className={`cp-pill-btn cp-pill-sm${stepCount === count ? " is-active" : ""}`}
                  aria-pressed={stepCount === count}
                  onClick={() => setStepCount(count)}
                >
                  {label("transitionSteps", { count })}
                </button>
              ))}
            </div>
            <div className="cp-grad-dir-group" role="group">
              <button
                type="button"
                className={`cp-pill-btn cp-pill-sm${interpMode === "rgb" ? " is-active" : ""}`}
                aria-pressed={interpMode === "rgb"}
                onClick={() => setInterpMode("rgb")}
              >
                {label("transitionModeRgb")}
              </button>
              <button
                type="button"
                className={`cp-pill-btn cp-pill-sm${interpMode === "hsl" ? " is-active" : ""}`}
                aria-pressed={interpMode === "hsl"}
                onClick={() => setInterpMode("hsl")}
              >
                {label("transitionModeHsl")}
              </button>
            </div>
          </div>
        </div>

        <div
          className="cp-trans-smooth-bar"
          style={{ background: pairGradient }}
          aria-hidden="true"
        />

        <div className="cp-trans-steps-strip">
          {steps.map((hex, idx) => {
            const ink = getReadableTextColor(hex);
            return (
              <button
                key={`${hex}-${idx}`}
                type="button"
                className="cp-trans-step-btn"
                style={{ backgroundColor: hex, color: ink }}
                onClick={() => onCopyHex(hex)}
                aria-label={`${label("copyHex")} ${hex}`}
                title={label("classicsClickSwatchHint", { hex })}
              >
                <span className="cp-trans-step-hex">{hex}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
